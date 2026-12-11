"""Skills each target role expects. Used by the resume doctor and the career
roadmap, so "missing skills" always means the same thing. `must` skills are
needed, `one_of` means any one skill of the group is enough, `nice` skills
make the profile stronger."""

from .nlp_processor import SKILLS as BASE_SKILLS, _contains

ROLES = {
    "Software Engineer": {
        "must": ["data structures", "algorithms", "git", "sql", "system design"],
        "one_of": [["python", "java", "c++", "javascript"]],
        "nice": ["docker", "aws", "linux", "rest api", "testing"],
    },
    "Backend Developer": {
        "must": ["sql", "rest api", "git", "data structures", "algorithms", "linux"],
        "one_of": [["python", "java", "node.js"]],
        "nice": ["docker", "redis", "postgresql", "aws", "system design", "testing"],
    },
    "Frontend Developer": {
        "must": ["html", "css", "javascript", "git", "react", "rest api"],
        "one_of": [],
        "nice": ["typescript", "tailwind", "next.js", "testing", "redux"],
    },
    "Full Stack Developer": {
        "must": ["html", "css", "javascript", "react", "sql", "git", "rest api"],
        "one_of": [["node.js", "django", "flask", "fastapi", "java"]],
        "nice": ["typescript", "docker", "mongodb", "aws", "testing"],
    },
    "Data Analyst": {
        "must": ["sql", "excel", "python", "pandas", "statistics"],
        "one_of": [["power bi", "tableau"]],
        "nice": ["numpy", "matplotlib", "git"],
    },
    "Data Scientist / ML Engineer": {
        "must": ["python", "machine learning", "pandas", "numpy", "sql", "statistics"],
        "one_of": [["tensorflow", "pytorch", "scikit-learn"]],
        "nice": ["deep learning", "nlp", "docker", "aws", "git"],
    },
    "DevOps / Cloud Engineer": {
        "must": ["linux", "git", "docker", "kubernetes", "ci/cd", "bash"],
        "one_of": [["aws", "azure", "gcp"]],
        "nice": ["terraform", "python", "monitoring"],
    },
    "Java Developer": {
        "must": ["java", "sql", "spring boot", "rest api", "git", "data structures"],
        "one_of": [],
        "nice": ["hibernate", "microservices", "docker", "mysql", "testing"],
    },
    "Mobile App Developer": {
        "must": ["git", "rest api", "data structures"],
        "one_of": [["kotlin", "flutter", "react native", "swift"]],
        "nice": ["firebase", "sqlite", "testing"],
    },
    "QA / Test Engineer": {
        "must": ["manual testing", "test cases", "sql", "git", "api testing"],
        "one_of": [["selenium", "cypress"], ["java", "python", "javascript"]],
        "nice": ["jira", "ci/cd", "postman"],
    },
}
DEFAULT_ROLE = "Software Engineer"

# other spellings, on top of the base skill list used by the ATS score
ALIASES = {
    "ci/cd": ["ci/cd", "cicd", "github actions", "jenkins", "gitlab ci"],
    "kubernetes": ["kubernetes", "k8s"],
    "scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "spring boot": ["spring boot", "springboot"],
    "statistics": ["statistics", "statistical"],
    "system design": ["system design", "low level design", "high level design"],
    "power bi": ["power bi", "powerbi"],
    "react native": ["react native"],
    "manual testing": ["manual testing"],
    "test cases": ["test cases", "test case"],
    "api testing": ["api testing", "postman"],
    "excel": ["excel", "ms excel"],
    "gcp": ["gcp", "google cloud"],
    "azure": ["azure"],
    "next.js": ["next.js", "nextjs"],
    "bash": ["bash", "shell scripting", "shell script"],
    "nlp": ["nlp", "natural language processing"],
    "testing": ["unit testing", "pytest", "jest", "junit", "testing"],
    "monitoring": ["prometheus", "grafana", "monitoring"],
    "tableau": ["tableau"], "kotlin": ["kotlin"], "flutter": ["flutter"], "swift": ["swift"],
    "firebase": ["firebase"], "sqlite": ["sqlite"], "selenium": ["selenium"], "cypress": ["cypress"],
    "jira": ["jira"], "terraform": ["terraform"], "redis": ["redis"], "microservices": ["microservices"],
    "hibernate": ["hibernate"], "matplotlib": ["matplotlib"], "redux": ["redux"], "postman": ["postman"],
}
ALL_ALIASES = {**{k: list(v) for k, v in BASE_SKILLS.items()}, **ALIASES}
# a skill in BASE_SKILLS that also has extra spellings keeps both
for _name, _extra in ALIASES.items():
    if _name in BASE_SKILLS:
        ALL_ALIASES[_name] = list(dict.fromkeys(BASE_SKILLS[_name] + _extra))


def skills_in_text(text):
    """Canonical skill names (lowercase) mentioned anywhere in the text."""
    lowered = (text or "").lower()
    return {name for name, words in ALL_ALIASES.items() if any(_contains(lowered, w) for w in words)}


def _coverage(role, have):
    spec = ROLES[role]
    total = len(spec["must"]) + len(spec["one_of"])
    got = sum(1 for s in spec["must"] if s in have) + sum(
        1 for g in spec["one_of"] if any(s in have for s in g))
    return got / total if total else 0


def detect_role(have):
    """Best fitting role for the skills a student already has."""
    if not have:
        return DEFAULT_ROLE
    best = max(ROLES, key=lambda r: (_coverage(r, have), r == DEFAULT_ROLE))
    return best if _coverage(best, have) > 0.15 else DEFAULT_ROLE


def skill_gap(have, role=None):
    """What a student has and misses for a role. `have` is a set of lowercase skills."""
    have = {s.lower() for s in have}
    auto = role not in ROLES
    role = detect_role(have) if auto else role
    spec = ROLES[role]

    missing_must = [s for s in spec["must"] if s not in have]
    group_missing = [g for g in spec["one_of"] if not any(s in have for s in g)]
    missing_nice = [s for s in spec["nice"] if s not in have]
    have_here = [s for s in spec["must"] + spec["nice"] if s in have] + [
        s for g in spec["one_of"] for s in g if s in have]
    return {
        "role": role,
        "auto_detected": auto,
        "coverage": round(_coverage(role, have) * 100),
        "have": list(dict.fromkeys(have_here)),
        "missing_must": missing_must,
        "missing_one_of": group_missing,  # e.g. [["python", "java", "node.js"]]
        "missing_nice": missing_nice,
        # single skills in the order a student should learn them
        "learn_order": missing_must + [g[0] for g in group_missing] + missing_nice,
    }
