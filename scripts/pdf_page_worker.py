import base64
import io
import json
import sys
from PIL import Image
from pypdf import PdfReader

readers = {}

def get_reader(path):
    if path not in readers:
        # Keep only one open PdfReader cache if huge, clear if >4
        if len(readers) >= 4:
            readers.clear()
        readers[path] = PdfReader(path, strict=False)
    return readers[path]

def handle_req(req):
    cmd = req.get("cmd")
    pdf_path = req["path"]
    reader = get_reader(pdf_path)

    if cmd == "info":
        return {"ok": True, "numPages": len(reader.pages)}

    if cmd == "page":
        page_num = int(req["page"])
        idx = page_num - 1
        if idx < 0 or idx >= len(reader.pages):
            return {"ok": False, "error": f"Page {page_num} out of range"}
        page = reader.pages[idx]
        text = ""
        try:
            text = (page.extract_text() or "").strip()
        except Exception:
            text = ""

        # Check whether extracted text has real Arabic/Urdu letters or usable clean ASCII
        ar_ur = sum(
            1 for ch in text
            if ("\u0600" <= ch <= "\u06ff")
            or ("\u0750" <= ch <= "\u077f")
            or ("\ufb50" <= ch <= "\ufdff")
            or ("\ufe70" <= ch <= "\ufeff")
        )
        # If text has >=30 Arabic/Urdu letters, use selectable text directly without OCR
        if ar_ur >= 30 and not req.get("forceImage"):
            return {"ok": True, "source": "text", "text": text, "pngBase64": None}

        # Otherwise extract primary scanned image cleanly via Pillow -> PNG
        png_b64 = None
        try:
            best_img_data = None
            best_len = 0
            for im in page.images:
                if len(im.data) > best_len:
                    best_len = len(im.data)
                    best_img_data = im.data
            if best_img_data:
                pil_img = Image.open(io.BytesIO(best_img_data))
                if pil_img.mode not in ("L", "RGB"):
                    pil_img = pil_img.convert("L")
                # Scale down giant >1800px scans slightly for faster crisp OCR while keeping small ones untouched
                max_w = int(req.get("maxWidth", 1500))
                if pil_img.width > max_w:
                    new_h = int(pil_img.height * (max_w / pil_img.width))
                    pil_img = pil_img.resize((max_w, new_h), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                pil_img.save(buf, format="PNG", optimize=False)
                png_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        except Exception as img_err:
            return {"ok": False, "error": f"Image extract failed p.{page_num}: {img_err}"}

        return {"ok": True, "source": "image", "text": text, "pngBase64": png_b64}

    return {"ok": False, "error": f"Unknown cmd: {cmd}"}

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        req = json.loads(line)
        resp = handle_req(req)
    except Exception as e:
        resp = {"ok": False, "error": str(e)}
    sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
    sys.stdout.flush()
