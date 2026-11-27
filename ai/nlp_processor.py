import re

# canonical skill -> other spellings people use on resumes
SKILLS = {
    "python": ["python"],
    "java": ["java"],
    "c++": ["c++"],
    "c": [],  # too ambiguous to match as a word; skipped on purpose
    "javascript": ["javascript", "js", "es6"],
    "typescript": ["typescript"],
    "react": ["react", "reactjs", "react.js"],
    "node.js": ["node.js", "nodejs", "node"],
    "express": ["express", "express.js"],
    "django": ["django"],
    "flask": ["flask"],
    "fastapi": ["fastapi"],
    "sql": ["sql"],
    "mysql": ["mysql"],
    "postgresql": ["postgresql", "postgres"],
    "mongodb": ["mongodb", "mongo"],
    "html": ["html", "html5"],
    "css": ["css", "css3"],
    "tailwind": ["tailwind", "tailwindcss"],
    "git": ["git"],
    "github": ["github"],
    "docker": ["docker"],
    "aws": ["aws", "amazon web services"],
    "linux": ["linux"],
    "rest api": ["rest api", "rest apis", "restful"],
    "machine learning": ["machine learning", "ml"],
    "deep learning": ["deep learning"],
    "data structures": ["data structures", "dsa"],
    "algorithms": ["algorithms"],
    "pandas": ["pandas"],
    "numpy": ["numpy"],
    "tensorflow": ["tensorflow"],
    "pytorch": ["pytorch"],
}

SKILLS = {name: aliases for name, aliases in SKILLS.items() if aliases}


def _contains(text, term):
    """Whole-word match that also works for terms like c++ and node.js."""
    pattern = r"(?<![a-z0-9+#])" + re.escape(term) + r"(?![a-z0-9+#])"
    return re.search(pattern, text) is not None


def find_skills(text, extra_skills=None):
    """Return canonical skill names found in the text. `extra_skills` lets the
    caller add skills (e.g. the ones a job asks for) to look for."""
    lowered = text.lower()
    found = []

    for name, aliases in SKILLS.items():
        if any(_contains(lowered, alias) for alias in aliases):
            found.append(name)

    for skill in extra_skills or []:
        if skill not in found and _contains(lowered, skill):
            found.append(skill)

    return found


def process_resume(text, extra_skills=None):
    return {
        "tokens": [],
        "entities": [],
        "skills": find_skills(text, extra_skills),
    }
