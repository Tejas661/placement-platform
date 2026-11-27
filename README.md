# Placement Platform

AI-powered campus placement platform: job listings, application tracking,
resume analyzer and a voice mock interview. Students and recruiters have
separate dashboards.

**Stack:** Django + Django REST Framework + JWT (backend), React + Vite (frontend), Gemini API (AI feedback).

## Run the backend

```bash
python -m venv venv
venv\Scripts\activate          # Windows   (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env         # Mac/Linux: cp .env.example .env
# open .env and fill DJANGO_SECRET_KEY and GEMINI_API_KEY
python manage.py migrate
python manage.py runserver
```

Generate a secret key: `python -c "import secrets; print(secrets.token_urlsafe(50))"`

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

## Tests

```bash
python manage.py test
```

## Main API endpoints

| Area | Endpoint |
|------|----------|
| Auth | `POST /api/accounts/signup/`, `POST /api/accounts/token/`, `POST /api/accounts/token/refresh/` |
| Profile | `GET/POST/PUT /api/accounts/profile/` |
| Jobs (public) | `GET /api/jobs/?q=&location=&job_type=&work_mode=` |
| Student | `apply/<id>/`, `my-applications/`, `recommended/`, `save/<id>/`, `saved/`, `stats/` |
| Recruiter | `create/`, `mine/`, `update/<id>/`, `delete/<id>/`, `applicants/<id>/`, `applications/<id>/status/` |
| AI | `analyze-resume/`, `resume-history/`, `evaluate-answer/`, `interview-history/` |
