"""ATS score. Every point is earned by something visible in the resume and every
check explains itself, so the student can see WHY the score is what it is.
Domain agnostic: a marketing or finance resume is judged by its own skills list,
not by a fixed list of programming languages."""

import re

HEADINGS = {
    "education": ("education", "academic", "academics", "qualification", "qualifications"),
    "skills": ("skills", "technical skills", "key skills", "core competencies", "technologies", "tools"),
    "experience": ("experience", "work experience", "professional experience", "internship",
                   "internships", "employment", "work history"),
    "projects": ("projects", "project", "academic projects", "personal projects"),
    "summary": ("summary", "objective", "profile", "about me", "professional summary", "career objective"),
    "achievements": ("achievements", "certifications", "certificates", "awards", "accomplishments", "honors"),
}

ACTION_VERBS = set("""
built developed designed implemented created led improved reduced increased optimized deployed
automated managed launched analyzed integrated architected delivered achieved organized
coordinated presented trained mentored researched tested debugged migrated refactored
streamlined negotiated generated grew boosted saved won secured established initiated
collaborated engineered configured maintained monitored resolved supported ran drove
produced wrote published conducted executed owned scaled cut raised completed
""".split())

WEAK_PHRASES = ("responsible for", "worked on", "helped with", "helped in", "involved in",
                "assisted with", "duties included", "participated in", "tasked with")

QUANT = re.compile(
    r"(?<![\w.])(?:(?:[₹$]|rs\.?|inr)\s?\d[\d,.]*\s?(?:k|m|lakh|lakhs|cr|crore)?"
    r"|\d[\d,.]*\s?(?:%|x\b|k\b\+?|\+|lpa\b|ms\b|users|customers|clients|students|requests|"
    r"projects|apis|endpoints|members|records|downloads|views|followers|leads|sales|revenue|orders))",
    re.I,
)
ACADEMIC_LINE = re.compile(r"cgpa|gpa|percentage|marks|10th|12th|ssc|hsc|board|class x", re.I)
PHONE = re.compile(
    r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)"          # Indian mobile
    r"|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}"  # international
    r"|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}"                # 555-123-4567
)
BULLET = re.compile(r"^\s*[-•*–·▪●◦]\s*")


def heading_of(line):
    clean = line.strip().strip(":•-–|*# ").lower()
    if not clean or len(clean) > 40 or clean.endswith(".") or len(clean.split()) > 4:
        return None
    for name, words in HEADINGS.items():
        if any(clean == w or clean.startswith(w + " ") or clean.startswith(w + "&") for w in words):
            return name
    return None


def find_sections(text):
    """{'header': [...], 'education': [...], ...}: the lines under each heading."""
    sections, current = {"header": []}, "header"
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        name = heading_of(line)
        if name:
            current = name
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(line)
    return sections


def detect_sections(text):
    found = find_sections(text)
    return {name: bool(found.get(name)) for name in HEADINGS}


def detect_contact(text):
    lower = text.lower()
    return {
        "email": bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)),
        "phone": bool(PHONE.search(text)),
        "linkedin": "linkedin.com" in lower,
        "github": "github.com" in lower or "portfolio" in lower or "behance.net" in lower,
    }


def skills_from_section(lines):
    items, seen = [], set()
    for line in lines:
        if ":" in line:
            line = line.split(":", 1)[1]
        for part in re.split(r"[,;|•·\n]", line):
            item = part.strip(" -–*").strip()
            if 2 <= len(item) <= 40 and item.lower() not in seen:
                seen.add(item.lower())
                items.append(item)
    return items


def extract_structure(text):
    """Plain lines under Education / Experience / Projects / Skills, for display."""
    sections = find_sections(text)
    cut = lambda lines: [l[:160] for l in lines[:8]]
    return {
        "education": cut(sections.get("education", [])),
        "experience": cut(sections.get("experience", [])),
        "projects": cut(sections.get("projects", [])),
        "skills": skills_from_section(sections.get("skills", []))[:20],
    }


def calculate_ats(text, skills):
    """Return (score, breakdown, suggestions). Five checks, 100 points in total."""
    sections = find_sections(text)
    words = len(text.split())
    contact = detect_contact(text)
    lower = text.lower()
    breakdown, tips = [], []

    def tip(points, text):
        tips.append((points, text))

    def add(name, earned, maximum, note):
        breakdown.append({"name": name, "earned": earned, "max": maximum, "note": note})

    # 1. contact (15)
    pts = (5 if contact["email"] else 0) + (4 if contact["phone"] else 0) \
        + (4 if contact["linkedin"] else 0) + (2 if contact["github"] else 0)
    have = [k for k in ("email", "phone", "linkedin", "github") if contact[k]]
    add("Contact details", pts, 15, "Found: " + (", ".join(have) or "nothing"))
    if not contact["email"]: tip(5, "Add your email address at the top.")
    if not contact["phone"]: tip(4, "Add a phone number so recruiters can call you.")
    if not contact["linkedin"]: tip(4, "Add your LinkedIn profile link.")

    # 2. sections (20): education 6, skills 6, experience or projects 5, both 3
    has = {n: bool(sections.get(n)) for n in HEADINGS}
    pts = (6 if has["education"] else 0) + (6 if has["skills"] else 0) \
        + (5 if (has["experience"] or has["projects"]) else 0) \
        + (3 if (has["experience"] and has["projects"]) else 0)
    present = [n for n in ("education", "skills", "experience", "projects") if has[n]]
    add("Resume sections", pts, 20, "Headings found: " + (", ".join(present) or "none"))
    if not has["education"]: tip(6, "Add an 'Education' heading with your degree and year.")
    if not has["skills"]: tip(6, "Add a 'Skills' section. ATS systems look for it first.")
    if not (has["experience"] or has["projects"]):
        tip(8, "Add 'Projects' or 'Experience' with a clear heading.")

    # 3. skills (20): from YOUR skills section, plus known skills found anywhere
    listed = skills_from_section(sections.get("skills", []))
    n = max(len(listed), len(skills))
    pts = 20 if n >= 10 else 16 if n >= 7 else 12 if n >= 5 else 8 if n >= 3 else 4 if n >= 1 else 0
    add("Skills", pts, 20, f"{n} skill{'s' if n != 1 else ''} listed")
    if n < 7: tip(20 - pts, "List at least 7 relevant skills, matching the jobs you want.")

    # 4. impact and wording (25)
    body = [l for name, lines in sections.items() if name not in ("education", "skills") for l in lines
            if not ACADEMIC_LINE.search(l)]
    quantified = sum(1 for l in body if QUANT.search(l))
    work = sections.get("experience", []) + sections.get("projects", [])
    bullets = [BULLET.sub("", l) for l in work if BULLET.match(l)] or [l for l in work if len(l.split()) >= 4]
    strong = sum(1 for b in bullets if b.split() and b.split()[0].lower().strip(".,:") in ACTION_VERBS)
    verb_share = strong / len(bullets) if bullets else 0
    bullet_lines = sum(1 for l in work if BULLET.match(l))
    weak = [p for p in WEAK_PHRASES if p in lower]
    first_person = len(re.findall(r"\b(?:i|my|me)\b", lower))

    pts = min(12, quantified * 3) + round(min(1, verb_share / 0.6) * 8) \
        + (5 if bullet_lines >= 4 else 2 if bullet_lines >= 1 else 0)
    pts = max(0, pts - min(4, len(weak) * 2) - (2 if first_person > 3 else 0))
    add("Impact and wording", pts, 25,
        f"{quantified} measurable result{'s' if quantified != 1 else ''}, "
        f"{strong} of {len(bullets)} lines start with an action verb")
    if quantified < 3: tip(12 - quantified * 3, "Add numbers to your results, like 'cut load time by 30%' or 'served 500 users'.")
    if bullets and verb_share < 0.6: tip(8 - round(min(1, verb_share / 0.6) * 8), "Start each bullet with an action verb: built, led, improved, reduced.")
    if weak: tip(min(4, len(weak) * 2), "Replace vague phrases (" + ", ".join(weak) + ") with what you achieved.")
    if first_person > 3: tip(2, "Remove 'I' and 'my'. Resumes use short action phrases.")
    if work and bullet_lines < 4: tip(5 - (2 if bullet_lines else 0), "Use bullet points for your experience and projects.")

    # 5. length and readability (20)
    letters = sum(c.isalpha() for c in text)
    visible = sum(not c.isspace() for c in text) or 1
    alpha_ratio = letters / visible
    avg_word = sum(len(w) for w in text.split()) / words if words else 0
    length_pts = 12 if 300 <= words <= 750 else 7 if 200 <= words <= 1000 else 2
    read_pts = 8 if alpha_ratio >= 0.65 and 3 <= avg_word <= 9 else 3 if alpha_ratio >= 0.5 else 0
    add("Length and readability", length_pts + read_pts, 20,
        f"{words} words; text reads {'cleanly' if read_pts == 8 else 'poorly'}")
    if words < 300: tip(12 - length_pts, f"Your resume has {words} words. Aim for 300 to 750 with more detail on projects.")
    if words > 750: tip(12 - length_pts, "Your resume is long. Keep it to one or two pages.")
    if read_pts < 8: tip(8 - read_pts, "The text did not read cleanly. Use a simple single-column PDF without tables or icons.")

    score = min(100, sum(b["earned"] for b in breakdown))
    ranked = [text for _, text in sorted(tips, key=lambda t: -t[0])]  # biggest win first
    return score, breakdown, ranked[:8]


def calculate_ats_score(text, skills):
    return calculate_ats(text, skills)[0]
