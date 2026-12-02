from django.test import SimpleTestCase

from ai.ats_score import calculate_ats, detect_contact, detect_sections, extract_structure
from ai.nlp_processor import process_resume

STRONG = """Tejas Sharma
tejas@mail.com | +91 98765 43210 | linkedin.com/in/tejas | github.com/tejas
Summary
Backend developer who builds reliable APIs.
Skills
Python, Django, React, SQL, PostgreSQL, Git, Docker, REST API, AWS, Data Structures
Projects
- Built a placement portal with Django and React serving 500+ students
- Reduced resume screening time by 40% using automated ATS scoring
- Deployed the app on AWS with Docker, cutting release time by 60%
- Designed a REST API with 25 endpoints and 95% test coverage
Experience
Software Intern, Acme (2024)
- Developed 8 REST APIs that handled 10k requests per day
- Optimized SQL queries and improved response time by 35%
- Automated report generation, saving 12 hours every week
- Led a team of 3 interns to ship a dashboard in 6 weeks
Education
B.Tech Computer Science, ABC Institute, 2022 - 2026, CGPA 8.4
Certifications
AWS Cloud Practitioner, 2025""" + "\n" + " ".join(["Collaborated with designers and testers on weekly releases."] * 12)

MEDIUM = """Ravi Kumar
ravi@mail.com
Education
BCA, XYZ College 2023
Skills
Python, HTML, CSS
Projects
Made a calculator app
Worked on a website for a shop"""

WEAK = "Ravi Kumar. I am a hard working person. I know computer. I did my degree. Responsible for helping in office work. Worked on many things."


def run(text):
    return calculate_ats(text, process_resume(text)["skills"])


class AtsAccuracyTests(SimpleTestCase):
    def test_years_are_not_a_phone_number(self):
        text = "Asha\nasha@mail.com\nEducation\nB.Com 2021 - 2025\nExperience\nIntern 2023 2024 2025"
        self.assertFalse(detect_contact(text)["phone"])

    def test_real_phone_numbers_are_found(self):
        for number in ("9876543210", "+91 98765 43210", "+1 415 555 2671", "415-555-2671"):
            self.assertTrue(detect_contact(f"Call {number}")["phone"], number)

    def test_years_cgpa_and_percentages_are_not_achievements(self):
        text = "Skills\nPython\nExperience\n- Worked at Acme 2022-2024, roll no 4521\nEducation\nCGPA 8.4, 10th 85%"
        note = [b["note"] for b in run(text)[1] if b["name"].startswith("Impact")][0]
        self.assertTrue(note.startswith("0 measurable results"), note)

    def test_real_achievements_are_counted(self):
        text = "Experience\n- Grew followers by 45% in 3 months\n- Ran ads with 3.2x ROAS\n- Managed a Rs 50,000 budget"
        note = [b["note"] for b in run(text)[1] if b["name"].startswith("Impact")][0]
        self.assertTrue(note.startswith("3 measurable results"), note)

    def test_a_paragraph_without_headings_has_no_sections(self):
        found = detect_sections("I have experience with many tools and projects and education in school. Skills are good.")
        self.assertFalse(any(found.values()))

    def test_non_tech_resume_is_scored_fairly(self):
        text = """Neha Rao
neha@mail.com | 9876543210 | linkedin.com/in/neha
Skills
SEO, Google Ads, Content Strategy, Email Marketing, Analytics, Copywriting, Canva
Experience
- Grew Instagram followers by 45% in 3 months
- Ran Google Ads campaigns with 3.2x ROAS
- Wrote 40 blog posts that drove 12k visits
Education
MBA Marketing, 2025"""
        score, breakdown, _ = run(text)
        skills = [b for b in breakdown if b["name"] == "Skills"][0]
        self.assertGreaterEqual(skills["earned"], 16)
        self.assertGreaterEqual(score, 65)

    def test_strong_beats_medium_beats_weak(self):
        strong, medium, weak = run(STRONG)[0], run(MEDIUM)[0], run(WEAK)[0]
        self.assertGreaterEqual(strong, 85, strong)
        self.assertTrue(30 <= medium <= 65, medium)
        self.assertLessEqual(weak, 20, weak)
        self.assertGreater(strong, medium + 20)
        self.assertGreater(medium, weak + 15)

    def test_score_is_always_between_0_and_100_and_parts_add_up(self):
        for text in (STRONG, MEDIUM, WEAK, "x", "a b c " * 2000):
            score, breakdown, _ = run(text)
            self.assertTrue(0 <= score <= 100)
            self.assertEqual(sum(b["max"] for b in breakdown), 100)
            self.assertEqual(score, min(100, sum(b["earned"] for b in breakdown)))
            self.assertTrue(all(0 <= b["earned"] <= b["max"] for b in breakdown))

    def test_garbled_text_is_reported_as_unreadable(self):
        junk = "ÿþ ¤¥¦ §¨© ª«¬ ®¯° ±²³ " * 80
        note = [b["note"] for b in run(junk)[1] if b["name"].startswith("Length")][0]
        self.assertIn("poorly", note)

    def test_suggestions_match_the_problems(self):
        tips = " ".join(run(WEAK)[2]).lower()
        for word in ("email", "phone", "skills", "numbers"):
            self.assertIn(word, tips)

    def test_wording_tips_appear_once_the_structure_is_fine(self):
        text = STRONG + "\nResponsible for team tasks. Worked on many things. I did my best and I helped my team, I think."
        tips = " ".join(run(text)[2]).lower()
        self.assertIn("vague", tips)

    def test_biggest_wins_are_listed_first(self):
        tips = run(WEAK)[2]
        self.assertLessEqual(len(tips), 8)
        self.assertTrue(tips[0].startswith(("List at least 7", "Add 'Projects'", "Add numbers", "Add your email")))

    def test_structure_extraction(self):
        out = extract_structure(STRONG)
        self.assertIn("python", [s.lower() for s in out["skills"]])
        self.assertTrue(any("ABC Institute" in l for l in out["education"]))
        self.assertTrue(any("Software Intern" in l for l in out["experience"]))
        self.assertTrue(any("placement portal" in l for l in out["projects"]))
