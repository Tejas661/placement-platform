import re

SECTION_WORDS = {
    "education": ["education", "academic", "qualification"],
    "skills": ["skills", "technical skills", "technologies"],
    "projects": ["projects", "project"],
    "experience": ["experience", "internship", "work history", "employment"],
    "summary": ["summary", "objective", "profile", "about me"],
    "achievements": ["achievements", "certifications", "awards"],
}

ACTION_VERBS = [
    "built", "developed", "designed", "implemented", "created", "led",
    "improved", "reduced", "increased", "optimized", "deployed", "automated",
    "managed", "launched", "analyzed", "integrated", "architected",
]

WEAK_PHRASES = ["responsible for", "worked on", "helped with", "involved in"]


def detect_sections(text):
    lowered = text.lower()
    found = {}
    for section, words in SECTION_WORDS.items():
        found[section] = any(
            re.search(rf"(^|\n)\s*{re.escape(w)}\b", lowered) for w in words
        ) or any(w in lowered for w in words[:1])
    return found


def detect_contact(text):
    return {
        "email": bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)),
        "phone": bool(re.search(r"(\+?\d[\d\s-]{8,}\d)", text)),
        "linkedin": "linkedin.com" in text.lower(),
        "github": "github.com" in text.lower(),
    }


def calculate_ats(text, skills):
    """Return (score, breakdown, suggestions). Each breakdown item says how
    many points it earned and why, so the student knows what to fix."""
    lowered = text.lower()
    words = len(text.split())
    sections = detect_sections(text)
    contact = detect_contact(text)

    breakdown = []
    suggestions = []

    def add(name, earned, maximum, note):
        breakdown.append(
            {"name": name, "earned": earned, "max": maximum, "note": note}
        )

    # 1. skills (25)
    if len(skills) >= 8:
        pts = 25
    elif len(skills) >= 5:
        pts = 20
    elif len(skills) >= 3:
        pts = 12
    elif skills:
        pts = 6
    else:
        pts = 0
    add("Technical skills", pts, 25, f"{len(skills)} skills detected")
    if pts < 20:
        suggestions.append(
            "Add a clear Skills section listing the tools and languages you know."
        )

    # 2. sections (25)
    core = ["education", "skills", "projects", "experience"]
    have = [s for s in core if sections[s]]
    pts = round(len(have) / len(core) * 25)
    add("Key sections", pts, 25, f"Found: {', '.join(have) or 'none'}")
    for s in core:
        if not sections[s]:
            suggestions.append(f"Add a '{s.capitalize()}' section with a clear heading.")

    # 3. contact info (15)
    pts = (
        (5 if contact["email"] else 0)
        + (4 if contact["phone"] else 0)
        + (3 if contact["linkedin"] else 0)
        + (3 if contact["github"] else 0)
    )
    add("Contact details", pts, 15, "email, phone, LinkedIn, GitHub")
    if not contact["email"]:
        suggestions.append("Add your email address at the top of the resume.")
    if not contact["linkedin"] and not contact["github"]:
        suggestions.append("Add your LinkedIn or GitHub link.")

    # 4. impact: numbers + action verbs (20)
    numbers = len(re.findall(r"\b\d+(?:\.\d+)?\s?(?:%|k|x|\+)?", text))
    verbs = sum(1 for v in ACTION_VERBS if re.search(rf"\b{v}\b", lowered))
    pts = min(10, verbs * 2) + min(10, numbers)
    add("Impact and action verbs", pts, 20, f"{verbs} action verbs, {numbers} numbers")
    if numbers < 3:
        suggestions.append(
            "Add numbers to your bullet points (for example: 'reduced load time by 30%')."
        )
    if verbs < 4:
        suggestions.append(
            "Start bullet points with action verbs like built, designed, improved."
        )

    weak = [p for p in WEAK_PHRASES if p in lowered]
    if weak:
        suggestions.append(
            f"Replace vague phrases ({', '.join(weak)}) with what you actually achieved."
        )

    # 5. length (15)
    if 250 <= words <= 900:
        pts = 15
    elif 150 <= words < 250 or 900 < words <= 1200:
        pts = 8
    else:
        pts = 3
    add("Length", pts, 15, f"{words} words")
    if words < 250:
        suggestions.append("The resume looks short. Add more detail about projects.")
    if words > 900:
        suggestions.append("The resume is long. Keep it to one or two pages.")

    score = min(100, sum(item["earned"] for item in breakdown))
    return score, breakdown, suggestions[:8]


def calculate_ats_score(text, skills):
    """Kept for old callers: returns just the number."""
    return calculate_ats(text, skills)[0]
