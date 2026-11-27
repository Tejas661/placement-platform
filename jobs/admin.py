from django.contrib import admin

from .models import Application, Job, SavedJob


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("title", "company", "location", "job_type", "deadline", "owner")
    list_filter = ("job_type", "work_mode")
    search_fields = ("title", "company", "required_skills")


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("user", "job", "status", "applied_at")
    list_filter = ("status",)


admin.site.register(SavedJob)
