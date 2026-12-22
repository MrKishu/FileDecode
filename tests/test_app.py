import io, fitz, pytest, core
from app import app

def pdf(text="", **kw):
    d = fitz.open(); p = d.new_page()
    if text: p.insert_text((72, 72), text)
    return d.tobytes(**kw)

def fake(prompt, image=None):
    if image: return {"text": "scanned words", "readable": True}
    if prompt.startswith("Compare"): return {"unsupported": [], "missing": []}
    return {"about": "Sales were 999", "points": ["a"]}

@pytest.fixture(autouse=True)
def mock(monkeypatch): monkeypatch.setattr(core, "ask", fake)

def test_text_and_ocr():
    assert core.extract(pdf("word " * 30), 7)[0]["page"] == 7
    assert core.extract(pdf())[0]["ocr"]

def test_bad_files():
    locked = pdf("x", encryption=fitz.PDF_ENCRYPT_AES_256, user_pw="a", owner_pw="b")
    for data in (b"hello", b"%PDF-broken", locked):
        with pytest.raises(core.UserError): core.extract(data)
    r = app.test_client().post("/api/extract", data={"file": (io.BytesIO(b"x"), "a.txt")})
    assert r.status_code == 400

def test_flow_and_report():
    secs = core.sections([{"page": 1, "text": "1. Intro\n" + "Sales were 5.\n" * 2000}])
    assert len(secs) > 1
    s = core.explain(secs[0], {})
    assert s["checks"]["numbers"] == ["999"] and s["start"] == 1
    r = {"overview": {"title": "<T>"}, "sections": [s] * 30, "pageCount": 1, "ocr": []}
    assert not hasattr(core, "make_pdf")
    assert app.test_client().post("/api/pdf", json=r).status_code == 404
