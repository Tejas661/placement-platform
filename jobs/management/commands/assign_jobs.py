from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError

from jobs.models import Job


class Command(BaseCommand):
    help = "Give every job that has no owner to the given recruiter."

    def add_arguments(self, parser):
        parser.add_argument("username")

    def handle(self, *args, **options):
        try:
            user = User.objects.get(username=options["username"])
        except User.DoesNotExist:
            raise CommandError("No such user")

        updated = Job.objects.filter(owner__isnull=True).update(owner=user)
        self.stdout.write(self.style.SUCCESS(f"{updated} job(s) assigned to {user.username}"))
