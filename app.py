import logging, time
from flask import Flask, jsonify, request
from dotenv import load_dotenv
load_dotenv()
import core

app = Flask(__name__, static_folder="public", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 4_400_000
hits = {}

@app.before_request
def limit():
    if request.method == "POST":
        now = time.time()
        ip = request.headers.get("x-forwarded-for", request.remote_addr or "").split(",")[0]
        hits[ip] = [t for t in hits.get(ip, []) if now - t < 60] + [now]
        if len(hits[ip]) > 90:
            return jsonify(error="Too many requests. Wait a minute."), 429

@app.errorhandler(Exception)
def fail(e):
    if isinstance(e, core.UserError):
        return jsonify(error=str(e)), 400
    code = getattr(e, "code", 500)
    code = code if isinstance(code, int) and 400 <= code < 600 else 500
    logging.error("request failed: %s %s", type(e).__name__, code)
    msg = {429: "Gemini limit reached. Try again later.", 413: "This part of the file is too large."}
    return jsonify(error=msg.get(code, "Something went wrong. Please try again.")), code

@app.get("/")
def home():
    return app.send_static_file("index.html")

@app.post("/api/extract")
def extract():
    f = request.files.get("file")
    if not f or not f.filename.lower().endswith(".pdf"):
        raise core.UserError("Please choose a PDF file.")
    return jsonify(pages=core.extract(f.read(), int(request.form.get("start", 1))))

@app.post("/api/sections")
def split():
    return jsonify(sections=core.sections(request.get_json()["pages"]))

@app.post("/api/context")
def context():
    return jsonify(core.ask('Return {"title":"","overview":"","purpose":"","terms":[""],"conclusion":""} '
                            f"for this document:\n<<<{str(request.get_json()['text'])[:30000]}>>>"))

@app.post("/api/explain")
def explain():
    d = request.get_json()
    return jsonify(core.explain(d["section"], d["context"]))


if __name__ == "__main__":
    app.run()
