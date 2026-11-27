from django.urls import path

from . import views

urlpatterns = [
    # public + student
    path("", views.get_jobs),
    path("apply/<int:job_id>/", views.apply_job),
    path("my-applications/", views.my_applications),
    path("recommended/", views.recommended_jobs),
    path("save/<int:job_id>/", views.save_job),
    path("saved/", views.saved_jobs),
    path("stats/", views.stats),
    # recruiter
    path("create/", views.create_job),
    path("mine/", views.my_jobs),
    path("update/<int:job_id>/", views.update_job),
    path("delete/<int:job_id>/", views.delete_job),
    path("applicants/<int:job_id>/", views.job_applicants),
    path("applications/<int:application_id>/status/", views.update_application_status),
]
