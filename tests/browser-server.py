"""Start a loopback-only Django server with disposable browser-test data."""
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote

with TemporaryDirectory(prefix="rewear-browser-") as directory:
    database = quote((Path(directory) / "test.sqlite3").as_posix(), safe="/:")
    env = {**os.environ, "RENDER": "", "DATABASE_URL": f"sqlite:///{database}",
           "DJANGO_DEBUG": "1", "VOLUNTEER_PASSWORD": "local-browser-fixture-only"}
    for args in (["migrate", "--noinput"], ["prepare_staff"], ["runserver", "127.0.0.1:8471", "--noreload"]):
        subprocess.run([sys.executable, "manage.py", *args], env=env, check=True)
