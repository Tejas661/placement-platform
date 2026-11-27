def split_skills(text):
    return [s.strip().lower() for s in (text or "").split(",") if s.strip()]


def match_skills(required, have):
    """Compare a job's required skills with a student's skills.

    Both arguments are lists of lowercase skill names.
    Returns (matched, missing, percentage).
    """
    have_set = set(have)
    matched = [s for s in required if s in have_set]
    missing = [s for s in required if s not in have_set]
    percentage = round(len(matched) / len(required) * 100, 2) if required else 0
    return matched, missing, percentage
