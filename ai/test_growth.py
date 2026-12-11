import json
import os
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import StudentProfile, UserRole

from .code_review import estimate_time, static_check
from .dsa import BANK, pick_questions
from .models import CareerPlan, CodeReview, PlanTask, ResumeScan
from .resume_doctor import find_mistakes
from .roles import skill_gap, skills_in_text

RESUME = """Jane Roe
Education
B.Tech CSE 2027 CGPA 8.1
Skills
Python, Django, SQL, Docker, Kubernetes
Projects
- I built my own blog website using Django
- Worked on a chat app
- Responsible for the login module
- Made a todo app
"""


def student(name="stu", skills="python, sql, git"):
    u = User.objects.create_user(name, password="Str0ng-pass-123")
    UserRole.objects.create(user=u, role="student")
    StudentProfile.objects.create(user=u, college="C", course="CS", skills=skills, graduation_year=2027)
    return u


# ------------------------------------------------------------------ resume doctor

class SkillGapTests(APITestCase):
    def test_skill_detection_and_gap(self):
        have = skills_in_text("Python, Django, sklearn, k8s, Power BI")
        self.assertTrue({"python", "django", "scikit-learn", "kubernetes", "power bi"} <= have)
        gap = skill_gap({"python", "sql", "git"}, "Backend Developer")
        self.assertEqual(gap["role"], "Backend Developer")
        self.assertIn("rest api", gap["missing_must"])
        self.assertNotIn("sql", gap["missing_must"])
        self.assertEqual(gap["missing_one_of"], [])  # python satisfies the language group
        self.assertFalse(gap["auto_detected"])

    def test_auto_role_for_ml_skills(self):
        gap = skill_gap({"python", "machine learning", "pandas", "numpy"}, None)
        self.assertTrue(gap["auto_detected"])
        self.assertEqual(gap["role"], "Data Scientist / ML Engineer")


class MistakeTests(APITestCase):
    def test_finds_real_mistakes(self):
        found = {m["id"]: m for m in find_mistakes(RESUME)}
        for expected in ("weak_phrases", "no_numbers", "first_person", "no_email", "too_short", "unproven_skills"):
            self.assertIn(expected, found)
        self.assertIn("Worked on", found["weak_phrases"]["example"])
        severities = [m["severity"] for m in find_mistakes(RESUME)]
        self.assertEqual(severities, sorted(severities, key=["high", "medium", "low"].index))

    def test_clean_resume_has_few_mistakes(self):
        good = """Jane Roe jane@x.com +91 98765 43210 linkedin.com/in/jane github.com/jane
Summary
B.Tech student aiming for backend roles.
Skills
Python, Django, SQL, Docker
Projects
- Built a Django REST API serving 2000 users with 40% faster responses using Redis caching and SQL indexes
- Designed a Docker based CI pipeline that cut deploy time from 20 minutes to 5 minutes for the whole team
- Implemented SQL reports in Python that saved 6 hours every week for 12 club members across the college
Experience
- Optimized a Django search endpoint by 30% as an intern at a local startup during summer 2025 working on Python
Education
B.Tech CSE
""" + "word " * 150
        ids = {m["id"] for m in find_mistakes(good)}
        self.assertFalse(ids & {"weak_phrases", "no_numbers", "no_email", "first_person", "no_projects"})


class ResumeDoctorEndpointTests(APITestCase):
    URL = "/api/ai/resume-doctor/"

    def setUp(self):
        self.user = student()
        self.client.force_authenticate(self.user)

    def test_needs_a_scan_and_valid_input(self):
        self.assertEqual(self.client.post(self.URL, {}).status_code, 404)
        ResumeScan.objects.create(user=self.user, ats_score=50, text=RESUME)
        self.assertEqual(self.client.post(self.URL, {"scan_id": "abc"}).status_code, 400)
        self.assertEqual(self.client.post(self.URL, {"role": "Wizard"}).status_code, 400)

    def test_rules_result_without_ai(self):
        scan = ResumeScan.objects.create(user=self.user, ats_score=50, text=RESUME)
        with self.settings(GEMINI_API_KEY=None):
            res = self.client.post(self.URL, {"scan_id": scan.id, "role": "Backend Developer"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "rules")
        self.assertIn("rest api", res.data["skill_gap"]["missing_must"])
        self.assertTrue(res.data["mistakes"])
        self.assertGreaterEqual(len(res.data["plan"]), 1)
        self.assertIn("Backend Developer", res.data["roles"])

    def test_cannot_read_another_students_scan(self):
        other = student("other")
        scan = ResumeScan.objects.create(user=other, ats_score=50, text=RESUME)
        self.assertEqual(self.client.post(self.URL, {"scan_id": scan.id}).status_code, 404)

    def test_ai_plan_and_fallback(self):
        scan = ResumeScan.objects.create(user=self.user, ats_score=50, text=RESUME)
        fake = json.dumps({"summary": "Thin but promising.", "plan": [
            {"step": "Add numbers to the blog project", "impact": "high", "why": "no numbers"},
            {"step": "Add a LinkedIn link", "impact": "weird", "why": "contact"}],
            "rewrites": [{"original": "Worked on a chat app", "improved": "Built a chat app used by [X] people"}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.resume_doctor.call_gemini_json", return_value=fake):
            res = self.client.post(self.URL, {"scan_id": scan.id})
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["plan"][1]["impact"], "medium")  # unknown impact is cleaned
        self.assertTrue(res.data["mistakes"])  # mistakes always come from rules
        with self.settings(GEMINI_API_KEY="k"), patch("ai.resume_doctor.call_gemini_json", return_value='{"plan": []}'):
            res = self.client.post(self.URL, {"scan_id": scan.id})
        self.assertEqual(res.data["source"], "rules")


# ------------------------------------------------------------------ code review

PY_FAST = "def two_sum(nums, t):\n    seen = {}\n    for i, n in enumerate(nums):\n        if t - n in seen:\n            return [seen[t - n], i]\n        seen[n] = i\n"
PY_SLOW = "def f(a):\n    out = []\n    for x in a:\n        for y in a:\n            if x + y == 0 and a.index(x) >= 0:\n                out.append(x)\n    return out\n"
PY_FIB = "def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n"
PY_BAD = "def f(:\n    pass\n"
JS_NESTED = "function f(a){\n for (let i=0;i<a.length;i++){\n  for (let j=0;j<a.length;j++){ x++; }\n }\n}\n"
CPP_FIB = "int fib(int n){\n if(n<2) return n;\n return fib(n-1)+fib(n-2);\n}\nint main(){ return fib(5); }\n"


class StaticCheckTests(APITestCase):
    def est(self, code, lang="python"):
        f = static_check(code, lang)
        return estimate_time(f), f

    def test_python(self):
        self.assertEqual(self.est(PY_FAST)[0], "O(n)")
        t, f = self.est(PY_SLOW)
        self.assertEqual((t, f["loop_depth"], f["hidden_ops"]), ("O(n^3)", 2, ["index"]))
        t, f = self.est(PY_FIB)
        self.assertEqual(t, "O(2^n)")
        self.assertEqual(f["recursion"]["calls"], 2)
        self.assertEqual(self.est(PY_BAD)[1]["syntax_error"]["line"], 1)

    def test_memoized_recursion_is_not_exponential(self):
        code = "from functools import lru_cache\n@lru_cache(None)\ndef fib(n):\n    return n if n < 2 else fib(n-1) + fib(n-2)\n"
        self.assertEqual(self.est(code)[0], "O(n)")

    def test_other_languages(self):
        self.assertEqual(self.est(JS_NESTED, "javascript")[0], "O(n^2)")
        self.assertEqual(self.est(CPP_FIB, "c++")[0], "O(2^n)")
        # a function that is only CALLED once is not recursive
        self.assertIsNone(static_check("int f(int n){ return n; }\nint main(){ return f(1); }\n", "c++")["recursion"])


class CodeReviewEndpointTests(APITestCase):
    URL = "/api/ai/code-review/"

    def setUp(self):
        self.user = student()
        self.client.force_authenticate(self.user)

    def post(self, code, **kw):
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(self.URL, {"code": code, **kw}, format="json")

    def test_validation(self):
        self.assertEqual(self.post("x").status_code, 400)
        self.assertEqual(self.post("a" * 8001).status_code, 400)
        self.assertEqual(self.post(PY_FAST, language="cobol").status_code, 400)
        self.assertEqual(self.post(PY_FAST, problem="p" * 1501).status_code, 400)

    def test_code_is_never_executed(self):
        marker = "/tmp/claude_should_not_exist.txt"
        if os.path.exists(marker):
            os.remove(marker)
        res = self.post(f"open('{marker}', 'w').write('x')\nprint(1)\n")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(os.path.exists(marker))

    def test_syntax_error_is_always_reported(self):
        res = self.post(PY_BAD + "# padding line\n")
        self.assertEqual(res.data["verdict"]["level"], "incorrect")
        self.assertLessEqual(res.data["score"], 25)
        self.assertIn("Syntax error", res.data["logic_issues"][0]["issue"])
        self.assertEqual(res.data["logic_issues"][0]["line_hint"], "line 1")

    def test_slow_code_gets_weak_topics_and_real_practice(self):
        res = self.post(PY_SLOW, problem="Find pairs")
        self.assertEqual(res.data["source"], "rules")
        self.assertEqual(res.data["complexity"]["time"], "O(n^3)")
        self.assertTrue(res.data["complexity"]["estimated"])
        weak = {w["topic"] for w in res.data["weak_topics"]}
        self.assertTrue({"complexity", "hashing"} <= weak)
        real = {title for pool in BANK.values() for title, _ in pool}
        self.assertTrue(res.data["practice"])
        self.assertTrue(all(q["title"] in real for q in res.data["practice"]))
        self.assertTrue(res.data["improvement_plan"])
        saved = CodeReview.objects.get(id=res.data["id"])
        self.assertEqual(saved.user, self.user)
        self.assertIn("hashing", saved.weak_topics)

    def test_ai_result_is_cleaned_and_cannot_hide_a_syntax_error(self):
        fake = json.dumps({
            "logic_verdict": "correct", "logic_score": 150, "time_complexity": "O(n)", "space_complexity": "O(1)",
            "optimal_time": "O(n)", "is_optimal": True, "topics": ["arrays", "made-up-topic"],
            "weak_topics": [{"topic": "graphs", "why": "w"}, {"topic": "not-real", "why": "x"}],
            "logic_issues": [{"issue": "off by one", "line_hint": "line 3", "fix": "use <="}],
            "improvement_plan": [{"step": "Dry run it", "topic": "arrays"}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.code_review.call_gemini_json", return_value=fake):
            res = self.client.post(self.URL, {"code": PY_FAST + "# ok\n"}, format="json")
            bad = self.client.post(self.URL, {"code": PY_BAD + "# padding\n"}, format="json")
        self.assertEqual(res.data["source"], "ai")
        self.assertEqual(res.data["score"], 100)
        self.assertEqual(res.data["topics"], ["arrays"])
        self.assertEqual([w["topic"] for w in res.data["weak_topics"]], ["graphs"])
        self.assertFalse(res.data["complexity"]["estimated"])
        self.assertEqual(bad.data["verdict"]["level"], "incorrect")  # AI said "correct", code proved otherwise
        self.assertLessEqual(bad.data["score"], 25)

    def test_ai_failure_falls_back_to_static_checks(self):
        with self.settings(GEMINI_API_KEY="k"), patch("ai.code_review.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.client.post(self.URL, {"code": PY_SLOW}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["source"], "rules")

    def test_history_counts_recurring_weak_topics(self):
        self.post(PY_SLOW)
        self.post(PY_SLOW + "# again\n")
        self.post(PY_FIB)
        res = self.client.get(self.URL + "history/")
        self.assertEqual(len(res.data["reviews"]), 3)
        counts = {c["topic"]: c["count"] for c in res.data["recurring_weak_topics"]}
        self.assertEqual(counts["complexity"], 2)
        self.assertEqual(counts["dynamic programming"], 1)
        self.assertTrue(res.data["next_practice"])
        other = student("other")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(self.URL + "history/").data["reviews"], [])


# ------------------------------------------------------------------ roadmap

class RoadmapTests(APITestCase):
    CREATE = "/api/ai/roadmap/create/"

    def setUp(self):
        self.user = student()
        self.client.force_authenticate(self.user)

    def make(self, **kw):
        body = {"target_lpa": 20, "weeks": 12, "hours_per_day": 3, "level": "beginner", **kw}
        with self.settings(GEMINI_API_KEY=None):
            return self.client.post(self.CREATE, body, format="json")

    def test_validation(self):
        for bad in ({"target_lpa": "abc"}, {"target_lpa": 1}, {"target_lpa": 500}, {"weeks": 100},
                    {"hours_per_day": 0}, {"level": "god"}, {"role": "Wizard"}):
            self.assertEqual(self.make(**bad).status_code, 400, bad)

    def test_only_students(self):
        boss = User.objects.create_user("boss", password="Str0ng-pass-123")
        UserRole.objects.create(user=boss, role="recruiter")
        self.client.force_authenticate(boss)
        self.assertEqual(self.client.get("/api/ai/roadmap/").status_code, 403)

    def test_no_plan_yet(self):
        res = self.client.get("/api/ai/roadmap/")
        self.assertIsNone(res.data["plan"])
        self.assertIn("Backend Developer", res.data["roles"])

    def test_plan_is_complete_and_consistent(self):
        res = self.make()
        self.assertEqual(res.status_code, 201)
        plan = res.data["plan"]
        self.assertEqual(len(plan["weeks"]), 12)
        self.assertTrue(all(w["total"] >= 5 for w in plan["weeks"]))
        self.assertEqual(plan["progress"]["done"], 0)
        self.assertEqual(plan["progress"]["behind"], 0)  # nothing is late on day one
        self.assertEqual(plan["report"]["source"], "rules")
        learn = [s["skill"] for s in plan["report"]["skills_to_learn"]]
        self.assertNotIn("data structures", learn)  # the DSA track teaches it
        self.assertEqual(learn[-1], "system design")  # 20 LPA needs it, but only after the basics
        self.assertEqual(plan["weeks"][0]["skills"], [learn[0]])
        self.assertEqual(plan["report"]["tier"], "Product company level")
        self.assertTrue(plan["report"]["milestones"])
        for week in range(1, 13):
            days = [t["day"] for t in plan["tasks"] if t["week"] == week]
            self.assertIn(7, days)
        self.assertEqual(plan["weeks"][-1]["phase"], "interview")
        tasks = PlanTask.objects.filter(plan_id=plan["id"])
        self.assertAlmostEqual(
            sum(t.hours for t in tasks if t.week == 1 and t.day == 1), 3.0, places=1)  # skill + dsa = daily hours

    def test_problems_belong_to_the_topic_of_that_day(self):
        plan = self.make().data["plan"]
        checked = 0
        for t in plan["tasks"]:
            if t["category"] == "dsa" and t["title"].startswith("Practice ") and t["detail"].startswith("Solve: "):
                topic = t["title"].split("Practice ")[1].split(" (")[0]
                pool = BANK["arrays"] if topic == "complexity" else BANK[topic]  # complexity practises on arrays
                titles = {name for name, _ in pool}
                others = {n for t, items in BANK.items() for n, _ in items} - titles
                detail = t["detail"]
                self.assertTrue(any(name in detail for name in titles), f"no {topic} problem in: {detail}")
                rest = detail
                for name in sorted(titles, key=len, reverse=True):  # "Two Sum II" contains "Two Sum"
                    rest = rest.replace(name, "")
                for name in others:  # a problem of another topic must never show up
                    self.assertNotIn(name, rest, f"{name} is not a {topic} problem")
                checked += 1
        self.assertGreater(checked, 10)

    def test_honest_reality_check(self):
        self.assertIn("stretch", self.make(weeks=12, hours_per_day=3).data["plan"]["report"]["reality_check"])
        easy = self.make(target_lpa=6, weeks=24, hours_per_day=4).data["plan"]["report"]
        self.assertIn("enough", easy["reality_check"])
        self.assertNotIn("guarantee", easy["reality_check"])  # the warning is only for high targets
        self.assertIn("cannot guarantee", self.make().data["plan"]["report"]["reality_check"])

    def test_weak_topics_from_code_reviews_come_first(self):
        CodeReview.objects.create(user=self.user, language="python", code="x" * 20, score=40,
                                  weak_topics=["graphs"])
        report = self.make().data["plan"]["report"]
        self.assertEqual(report["dsa_topics"][0]["topic"], "graphs")
        self.assertTrue(report["dsa_topics"][0]["from_code_review"])

    def test_ai_advice_is_validated(self):
        fake = json.dumps({
            "reality_check": "Hard but doable if you stay consistent.",
            "skill_reasons": {"docker": "Used to ship apps", "made-up": "x"},
            "projects": [{"title": "URL shortener", "skills": ["sql"], "why": "w"},
                         {"title": "Chat app", "skills": ["docker"], "why": "w"}, {"title": "Blog API", "skills": [], "why": "w"}],
            "interview_prep": ["Do mocks"], "milestones": [{"week": 4, "goal": "Arrays done"}, {"week": 99, "goal": "bad"}]})
        with self.settings(GEMINI_API_KEY="k"), patch("ai.roadmap.call_gemini_json", return_value=fake):
            res = self.client.post(self.CREATE, {"target_lpa": 20, "weeks": 12, "hours_per_day": 3}, format="json")
        report = res.data["plan"]["report"]
        self.assertEqual(report["source"], "ai")
        self.assertEqual([m["week"] for m in report["milestones"]], [4])
        docker = next(s for s in report["skills_to_learn"] if s["skill"] == "docker")
        self.assertEqual(docker["why"], "Used to ship apps")
        self.assertEqual(report["projects"][0]["title"], "URL shortener")
        with self.settings(GEMINI_API_KEY="k"), patch("ai.roadmap.call_gemini_json", side_effect=RuntimeError("x")):
            res = self.client.post(self.CREATE, {"target_lpa": 20, "weeks": 12, "hours_per_day": 3}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["plan"]["report"]["source"], "rules")

    def test_ticking_tasks_tracks_progress_and_streak(self):
        plan = self.make().data["plan"]
        first = plan["tasks"][0]["id"]
        res = self.client.post(f"/api/ai/roadmap/tasks/{first}/", {"done": True}, format="json")
        self.assertEqual(res.data["plan"]["progress"]["done"], 1)
        self.assertEqual(res.data["plan"]["progress"]["streak"], 1)
        self.assertEqual(res.data["plan"]["weeks"][0]["done"], 1)
        res = self.client.post(f"/api/ai/roadmap/tasks/{first}/", {"done": False}, format="json")
        self.assertEqual(res.data["plan"]["progress"]["done"], 0)
        self.assertEqual(self.client.post(f"/api/ai/roadmap/tasks/{first}/", {"done": "yes"}, format="json").status_code, 400)

    def test_cannot_touch_another_students_task(self):
        task_id = self.make().data["plan"]["tasks"][0]["id"]
        self.client.force_authenticate(student("other"))
        res = self.client.post(f"/api/ai/roadmap/tasks/{task_id}/", {"done": True}, format="json")
        self.assertEqual(res.status_code, 404)

    def test_behind_and_week_status_when_days_pass(self):
        plan = self.make().data["plan"]
        CareerPlan.objects.filter(id=plan["id"]).update(created_at=timezone.now() - timedelta(days=10))
        data = self.client.get("/api/ai/roadmap/").data["plan"]
        self.assertEqual(data["progress"]["current_week"], 2)
        self.assertGreater(data["progress"]["behind"], 2)
        self.assertFalse(data["progress"]["on_track"])
        self.assertEqual(data["weeks"][0]["status"], "behind")
        self.assertEqual(data["weeks"][1]["status"], "current")
        self.assertEqual(data["weeks"][2]["status"], "upcoming")
        # finishing week 1 makes it complete
        for t in PlanTask.objects.filter(plan_id=plan["id"], week=1):
            self.client.post(f"/api/ai/roadmap/tasks/{t.id}/", {"done": True}, format="json")
        data = self.client.get("/api/ai/roadmap/").data["plan"]
        self.assertEqual(data["weeks"][0]["status"], "complete")

    def test_new_plan_replaces_the_old_one_and_reset_clears(self):
        old = self.make().data["plan"]["id"]
        new = self.make(target_lpa=10).data["plan"]["id"]
        self.assertNotEqual(old, new)
        self.assertEqual(CareerPlan.objects.filter(user=self.user, is_active=True).count(), 1)
        self.assertEqual(self.client.get("/api/ai/roadmap/").data["plan"]["id"], new)
        self.client.post("/api/ai/roadmap/reset/")
        self.assertIsNone(self.client.get("/api/ai/roadmap/").data["plan"])

    def test_short_plan_has_no_interview_phase_crash(self):
        res = self.make(weeks=4, hours_per_day=1, target_lpa=5)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(res.data["plan"]["weeks"]), 4)


class PickQuestionsTests(APITestCase):
    def test_levels_and_no_repeats(self):
        beginner = pick_questions(["arrays", "hashing"], "beginner", per_topic=3)
        self.assertEqual(beginner[0]["difficulty"], "easy")
        titles = [q["title"] for q in pick_questions(["hashing", "strings"], "intermediate", per_topic=5)]
        self.assertEqual(len(titles), len(set(titles)))  # "Group Anagrams" appears in both topics, only once here
        self.assertEqual(pick_questions(["unknown topic"]), [])
