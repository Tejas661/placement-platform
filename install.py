"""Installs the v6 update into your project.

Run it from your project folder (the one that contains manage.py):

    python platform-v6/install.py

It does four things, and tells you what it did:
  1. backs up every file it is about to replace into _backup_v6/
  2. copies the new files into place
  3. connects the new Resume Analyzer in frontend/src/App.jsx (the edit you never have to make by hand)
  4. runs  python manage.py migrate
Running it twice is safe.
"""
import pathlib
import re
import shutil
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
FILES = HERE / "files"
ROOT = pathlib.Path.cwd()


def say(msg):
    print(msg, flush=True)


def patch_app_jsx():
    path = ROOT / "frontend" / "src" / "App.jsx"
    if not path.exists():
        say("  ! frontend/src/App.jsx not found, skipped")
        return False
    text = path.read_text(encoding="utf-8")
    if "ResumeAnalyzerPage" in text:
        say("  = App.jsx already uses the new Resume Analyzer")
        return True

    imports = list(re.finditer(r"^import .*$", text, re.M))
    route = re.search(r'(path="/resume-analyzer".*?)<ResumeAnalyzer\s*/>', text, re.S)
    if not imports or not route:
        say("  ! Could not find the Resume Analyzer route in App.jsx.")
        say('    Do this by hand: add  import ResumeAnalyzerPage from "./ResumeAnalyzer";  at the top,')
        say("    and change <ResumeAnalyzer /> to <ResumeAnalyzerPage /> inside the /resume-analyzer route.")
        return False

    text = text[: route.start()] + route.group(1) + "<ResumeAnalyzerPage />" + text[route.end():]
    last = imports[-1]
    text = text[: last.end()] + '\nimport ResumeAnalyzerPage from "./ResumeAnalyzer";' + text[last.end():]
    backup = ROOT / "_backup_v6" / "frontend" / "src" / "App.jsx"
    backup.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists():
        shutil.copy2(path, backup)
    path.write_text(text, encoding="utf-8")
    say("  + App.jsx now uses the new Resume Analyzer")
    return True


def main():
    if not (ROOT / "manage.py").exists():
        say("Run this from your project folder (the one with manage.py).")
        sys.exit(1)

    say("Installing platform v6 ...")
    copied = 0
    for src in sorted(FILES.rglob("*")):
        if not src.is_file():
            continue
        rel = src.relative_to(FILES)
        dest = ROOT / rel
        if dest.exists() and dest.read_bytes() == src.read_bytes():
            continue
        if dest.exists():
            backup = ROOT / "_backup_v6" / rel
            backup.parent.mkdir(parents=True, exist_ok=True)
            if not backup.exists():
                shutil.copy2(dest, backup)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
        copied += 1
        say(f"  + {rel}")
    say(f"{copied} file(s) updated (old versions are in _backup_v6/)")

    patched = patch_app_jsx()

    say("Updating the database ...")
    result = subprocess.run([sys.executable, "manage.py", "migrate"], cwd=ROOT)
    if result.returncode != 0:
        say("! migrate failed. Make sure your virtual environment is active (venv\\Scripts\\activate), then run:")
        say("    python manage.py migrate")
        sys.exit(result.returncode)

    say("")
    say("Done. Now restart both servers:")
    say("   python manage.py runserver        (and in the frontend folder:  npm run dev)")
    if not patched:
        say("Remember the one manual App.jsx edit shown above.")


if __name__ == "__main__":
    main()
