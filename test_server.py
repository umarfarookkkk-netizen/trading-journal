"""Test against a new, temporary database. No user data is read."""
from io import BytesIO
from pathlib import Path
import json
import tempfile
import unittest

import server

EXAMPLE = dict(id="test1",closed="2026-12-22T09:30",symbol="TEST",side="Long",qty=2,
               entry=100,exit=105,point=10,fees=4,risk=50,strategy="Practice",
               plan="Followed",mood="Calm",notes="Trader's test",image="")


def request(path, data=None, host=None):
    raw = json.dumps(data).encode()
    env = {"REQUEST_METHOD": "POST" if data is not None else "GET", "PATH_INFO":path,
           "HTTP_HOST":host or f"{server.HOST}:{server.PORT}", "CONTENT_TYPE":"application/json",
           "CONTENT_LENGTH":str(len(raw)), "wsgi.input":BytesIO(raw)}
    status = []
    body = b"".join(server.application(env, lambda code, headers: status.append(int(code[:3]))))
    return status[0], body


def change(version, writes=(), deletes=()):
    return {"revision":version,"writes":list(writes),"deletes":list(deletes)}


class JournalTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        old_path = server.DB
        self.addCleanup(setattr, server, "DB", old_path)
        server.DB = Path(temp.name) / "test.sqlite3"
        server.initialize()
        self.path = "/api/journals/INR"

    def test_create_read_edit_restart_delete(self):
        self.assertEqual(request(self.path,change(0,[EXAMPLE]))[0],200)
        self.assertEqual(json.loads(request(self.path)[1])["rows"],[EXAMPLE])
        updated = dict(EXAMPLE,side="Short",risk=None)
        self.assertEqual(request(self.path,change(1,[updated]))[0],200)
        server.initialize()
        self.assertEqual(json.loads(request(self.path)[1])["rows"],[updated])
        self.assertEqual(request(self.path,change(2,deletes=["test1"]))[0],200)
        self.assertEqual(json.loads(request(self.path)[1]),dict(revision=3,rows=[]))

    def test_separate_journals(self):
        for key in server.JOURNALS:
            self.assertEqual(request("/api/journals/"+key,change(0,[dict(EXAMPLE,notes=key)]))[0],200)
        request(self.path,change(1,deletes=["test1"]))
        for key in ("sample","USD"):
            self.assertEqual(server.read_journal(key)["rows"][0]["notes"],key)

    def test_no_stale_overwrite(self):
        request(self.path,change(0,[EXAMPLE]))
        self.assertEqual(request(self.path,change(0,deletes=["test1"]))[0],409)
        self.assertEqual(server.read_journal("INR")["rows"],[EXAMPLE])

    def test_invalid_input_does_not_partially_save(self):
        for bad in ({"qty":0}, {"risk":0}, {"fees":-1}, {"point":0}, {"side":"Invalid"},
                    {"closed":"2026-02-30T00:00"}, {"symbol":"<html>"}, {"fees":0.123}):
            self.assertEqual(request(self.path,change(0,[EXAMPLE,dict(EXAMPLE,**bad)]))[0],400)
        self.assertEqual(server.read_journal("INR"),dict(revision=0,rows=[]))

    def test_files_and_boundaries(self):
        for filename in server.FILES:
            self.assertEqual(request("/"+filename)[0],200)
        self.assertIn(b"Trade Journal",request("/")[1])
        self.assertIn(b"/api/journals/",request("/storage.js")[1])
        self.assertEqual(request("/sqlite-storage.js")[0],404)
        self.assertEqual(request("/schema.sql")[0],404)
        self.assertEqual(request("/journal.sqlite3")[0],404)
        self.assertEqual(request("/api/journals/OTHER")[0],404)
        self.assertEqual(request(self.path,host="unrelated.invalid")[0],403)


if __name__ == "__main__":
    unittest.main()

