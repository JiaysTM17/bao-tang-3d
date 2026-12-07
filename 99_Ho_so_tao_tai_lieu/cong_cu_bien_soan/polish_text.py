import re

VI_DIAC_LOWER = r"\u00E0-\u00F6\u00F8-\u00FF\u0103\u0111\u0129\u0169\u01A1\u01B0\u1EA1-\u1EF9"
VI_ALPHA = r"A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u0102-\u01B0\u1EA0-\u1EF9"
VI_LOWER = "a-z" + VI_DIAC_LOWER

MASK_RE = re.compile(
    r"(?:https?|wss?|postgres(?:ql)?)://\S+?(?=[.,;)\]]*(?:\s|$))"
    r"|\{(?:[^{}]|\{[^{}]*\})*\"[^\"]+\"\s*:(?:[^{}]|\{[^{}]*\})*\}"
    r"|\[(?:\"[^\"]*\"|-?\d+(?:\.\d+)?|true|false|null)(?:\s*,\s*(?:\"[^\"]*\"|-?\d+(?:\.\d+)?|true|false|null))*\]"
    r"|&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);"
    r"|[A-Za-z]:\\[^\s,;()\[\]\"']+"
    r"|(?<![A-Za-z0-9_])[^\s()\[\]\"',;<>]+\.(?:docx|png|glb|ktx2|pdf|zip|json|py|ps1)\b"
    r"|\b(?:localhost|\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9-]+(?:\.[a-z0-9-]+)+):\d{2,5}\b"
    r"|\b(?:postgres|redis|minio|node|nginx|alpine|ubuntu|mongo|mysql|python):[A-Za-z0-9._-]+\b"
    r"|\burn:[a-z0-9-]+:[^\s,;()\[\]\"']+"
    r"|\b[a-z]+(?:-[a-z]+)+:[^\s,;()\[\]\"']+"
    r"|\b[1N]:N\b"
    r"|\b(?:OpenAI|OpenAPI|FastAPI|GenAI|SwaggerUI|ShadowDOM)\b"
)

RULE_A_REPLACEMENTS = [
    ("vàbộ", "và bộ"), ("vàfixture", "và fixture"), ("vàgiới", "và giới"),
    ("epochserver", "epoch server"), ("theoattempt", "theo attempt"), ("Bảnv", "Bản v"),
    ("vàýnghĩa", "và ý nghĩa"), ("vànhãn", "và nhãn"), ("vàtruy", "và truy"),
    ("vàchi", "và chi"), ("vàmột", "và một"), ("vàngười", "và người"),
    ("vàquy", "và quy"), ("vàkhông", "và không"), ("vàcông", "và công"),
    ("vàdữ", "và dữ"), ("vàkế", "và kế"), ("vàcách", "và cách"),
    ("vàtest", "và test"), ("vàconfig", "và config"), ("vàbudget", "và budget"),
    ("vàmock", "và mock"), ("vàquyền", "và quyền"), ("vàendpoint", "và endpoint"),
    ("vàđiều", "và điều"), ("vàđánh", "và đánh"), ("vàthêm", "và thêm"),
    ("vàphân", "và phân"), ("vàfallback", "và fallback"), ("vàthuyết", "và thuyết"),
    ("vàkhung", "và khung"), ("vàrawmetrics", "và số đo gốc"), ("cầngateway", "cần gateway"),
    ("nốiCMS", "nối CMS"), ("36BR", "36 BR"), ("36F", "36 F"),
    ("ởđây", "ở đây"), ("trongđó", "trong đó"), ("bổsung", "bổ sung"), ("củanó", "của nó"),
    ("vàoP0", "vào P0"), ("vàoP", "vào P"),
    ("theoCR", "theo CR"), ("ởCR", "ở CR"),
    ("trongBT", "trong BT"), ("ởBT06", "ở BT06"), ("ởBT", "ở BT"),
    ("Liên kếtF10", "Liên kết F10"), ("Liên kếtF", "Liên kết F"),
    ("vềA", "về A"), ("chuyểnB", "chuyển B"),
    ("gate3a/3b", "gate 3a/3b"),
    ("ởdomain", "ở domain"), ("trongtourrevision", "trong tour revision"),
    ("mởpublic", "mở public"), ("bổW", "bổ W"),
    ("backup7ngày4tuần", "backup 7 ngày 4 tuần"),
    ("rawTTL24h", "raw TTL24h"), ("rawTTL", "raw TTL"),
    ("Baseline1triển", "Baseline 1 triển"),
    ("1tour6điểm", "1 tour 6 điểm"), ("tour6điểm", "tour 6 điểm"), ("Tour6điểm", "Tour 6 điểm"),
    ("DOM2D", "DOM 2D"), ("slot3D", "slot 3D"), ("URL5phút", "URL 5 phút"),
    ("P2ngoài", "P2 ngoài"), ("release24h", "release 24h"),
    ("Raw24h", "Raw 24h"), ("log30d", "log 30d"), ("feedback90d", "feedback 90d"),
    ("12model", "12 model"), ("6model", "6 model"), ("12slot", "12 slot"),
    ("2release", "2 release"), ("2retry", "2 retry"), ("2revision", "2 revision"),
    ("2runs", "2 runs"), ("36quy", "36 quy"), ("4hotspot", "4 hotspot"),
    ("6step", "6 step"), ("5coldruns", "5 lần tải lạnh"), ("20roomchanges", "20 lần đổi phòng"),
    ("xem24", "xem 24"), ("xong80", "xong 80"), ("UAT5", "UAT 5"),
    ("74endpoint", "74 endpoint"), ("baseline600", "baseline 600"),
    ("chia84", "chia 84"), ("giao11", "giao 11"), ("khung12", "khung 12"),
    ("appVR", "ứng dụng VR"), ("tourrevision", "tour revision"),
    ("authschema", "auth schema"), ("hạ tầngidentity", "hạ tầng identity"),
    ("táchDB", "tách DB"), ("khớpbuild", "khớp build"), ("saiMIME", "sai MIME"),
    ("thiếuobject", "thiếu object"), ("haytest", "hay test"), ("cùngscope", "cùng scope"),
    ("unknownyear", "niên đại chưa biết"), ("UNKNOWNusage", "usage UNKNOWN"),
    ("backupmanifest", "backup manifest"), ("objectmanifest", "object manifest"),
    ("deletionjournal", "deletion journal"), ("coldruns", "lần tải lạnh"),
    ("roomchanges", "lần đổi phòng"), ("loadmock", "tải với mock"), ("rawmetrics", "số đo gốc"),
]

VI_PREP_BEFORE_NUM = r"sau|trong|qua|theo|gồm|cho|do|hay|như|backup"
VI_PREFIX_BEFORE_UPPER = r"và|trong|trước|sau|tại|có|cần|của|với|chạy|qua|đủ|tổng|tương đương|vào|ở|mở|bổ|theo|về|chuyển"
VI_UNITS = r"ca|giờ|phút|giây|ngày|tuần|tháng|năm|chức|khu|luồng|màn|điểm|mục|thẻ|bản|phiên|gói|bước|phần|câu|lần|hồ|hiện|báo|triển|tác|ứng|người|hoặc|và"


def polish(v):
    if isinstance(v, (list, tuple)):
        return [polish(x) for x in v]
    if isinstance(v, dict):
        return {k: polish(x) for k, x in v.items()}
    if not isinstance(v, str):
        return v

    masks = []

    def _mask(m):
        masks.append(m.group(0))
        return f"\uE000{len(masks) - 1}\uE001"

    v = MASK_RE.sub(_mask, v)

    v = re.sub(r"\bvà(?=(?:asset|cancel|chọn|coverage|mở|operator|rawmetrics|vùng))", "và ", v)
    for a, b in RULE_A_REPLACEMENTS:
        v = v.replace(a, b)

    v = re.sub(rf"\b({VI_PREFIX_BEFORE_UPPER})(?=[A-Z0-9])", r"\1 ", v)
    v = re.sub(rf"(?<=[{VI_LOWER}])(?=(?:BT\d|F\d|W\d|G\d|API\b|AI\b|UI\b|DOM\b|P[012]\b))", " ", v)

    v = re.sub(r",(?=[^\s\d])", ", ", v)
    v = re.sub(r"(?<!\d),(?=\d)", ", ", v)
    v = re.sub(rf";(?=\d|[{VI_LOWER}]{{2,}})", "; ", v)
    v = re.sub(
        rf"(\b(?:[{VI_ALPHA}]*[{VI_DIAC_LOWER}][a-z{VI_DIAC_LOWER}]*|P[012]|F\d+|W\d+|G\d+|API|AI|UI|DB|SLA)):(?=[{VI_ALPHA}0-9])",
        r"\1: ",
        v,
    )
    v = re.sub(rf"(\d+):(?=[a-z{VI_DIAC_LOWER}]*[{VI_DIAC_LOWER}])", r"\1: ", v)
    v = re.sub(rf"([{VI_ALPHA}]*[{VI_DIAC_LOWER}][a-z{VI_DIAC_LOWER}]*)(\d+)", r"\1 \2", v)
    v = re.sub(rf"\b({VI_PREP_BEFORE_NUM})(\d+)", r"\1 \2", v)
    v = re.sub(rf"(?<![{VI_ALPHA}])(\d+)(?=[a-z{VI_DIAC_LOWER}]*[{VI_DIAC_LOWER}])", r"\1 ", v)
    v = re.sub(rf"(?<![{VI_ALPHA}])(\d+)(?=(?:{VI_UNITS})\b)", r"\1 ", v)
    v = re.sub(rf"(?<![{VI_ALPHA}])(\d+)(?=(?:P[012]|GLB|AI|MB|Mbps|BR\b|F\b))", r"\1 ", v)
    v = re.sub(r"\b((?:P|F|W|T)\d+),(?=\d)", r"\1, ", v)

    v = re.sub(r"\uE000(\d+)\uE001", lambda m: masks[int(m.group(1))], v)
    return v


DEFECT_PATTERNS = [
    r"\bP [012]\b", r"\bKTX 2\b", r"44× 44", r"\b3 [ab]\b", r"\bR3[ \t]+F\b",
    r"\bOpen[ \t]+AI\b", r"\bOpen[ \t]+API\b", r"\bvàsố đo gốc\b", r"\b(?:P|F|W|T)\d+,(?=\d)",
    r"ởdomain", r"trongtour", r"mởpublic", r"bổW", r"\bBT 06\b", r"\bF 10\b",
    r"\b(?:24|12) h\b", r"\b(?:30|90) d\b",
    r"(?<!\d )\b(?:BT|BR|ADR|F|T|W|UC|UI|A|S|RV|HV|BM|CR|G|KTX) +\d",
    r"(?<!Phương án )(?<!Phuong an )(?<!Option )(?<!Nhóm )(?<!Nhom )(?<!Loại )(?<!Loai )(?<!Hạng )(?<!Hang )\bA +\d{2,}\b(?![ \t]*(?:nhân sự|người|tuần|tháng|năm|giờ|%|triệu|tỷ|USD|VND)\b)",
    r"(?<![A-Za-z0-9])\d+(?:,\d+)?:\s+\d+",
    r"localhost:\s+\d+", r"postgres:\s+\d+", r"redis:\s+\d+",
    r"Baseline1triển", r"1tour6điểm", r"tour6điểm", r"Tour6điểm",
    r"DOM2D", r"slot3D", r"URL5phút", r"P2ngoài",
    r"release24h", r"Raw24h", r"log30d", r"feedback90d",
    r"xem24", r"xong80", r"12model", r"6model", r"12slot",
    r"2release", r"2retry", r"2revision", r"2runs", r"36quy",
    r"4hotspot", r"6step", r"5coldruns", r"20roomchanges",
    r"74endpoint", r"baseline600", r"chia84", r"giao11", r"khung12",
    r"\bE[ \t]*2[ \t]+E\b", r"\bE[ \t]+2E\b", r"\d+[ \t]*×[ \t]+\d+", r"\d+[ \t]+×[ \t]*\d+",
    r"\bv[ \t]+[1-9]\b", r"\bk[ \t]+\d+\b", r"\bp[ \t]+(?:50|95)\b", r"\b5[ \t]+xx\b", r"\bfallback_2[ \t]+d\b",
    r"[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ][A-Z]",
    r"(?:ởđây|trongđó|bổsung|củanó|nốiCMS|táchDB|khớpbuild|saiMIME|thiếuobject|haytest|cùngscope|epochserver|theoattempt|cầngateway|36BR|36F)",
    r"(?i)(?<!\d)\d+(?:giờ|tuần|hồ sơ|điểm|màn|thẻ|câu)\b|(?<![0-9a-fA-FxX-])\d+(?-i:ca)\b(?!-[0-9a-fA-F])",
]
COMPILED_DEFECTS = [re.compile(p) for p in DEFECT_PATTERNS]


def _iter_strings(obj, path="root"):
    if isinstance(obj, str):
        yield path, obj
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            yield from _iter_strings(item, f"{path}[{i}]")
    elif isinstance(obj, dict):
        for k, val in obj.items():
            if k in {"path", "id", "version", "date"}:
                continue
            yield from _iter_strings(val, f"{path}.{k}")


def assert_no_mangled_tokens(docs, trace):
    hits = []
    for label, root_obj in [("docs", docs), ("trace", trace)]:
        for jpath, text in _iter_strings(root_obj, label):
            for pat in COMPILED_DEFECTS:
                m = pat.search(text)
                if m:
                    hits.append(f"{jpath} matched {pat.pattern!r}: {m.group(0)!r}")
    assert not hits, f"polish_text defect(s) detected ({len(hits)}): " + "; ".join(hits[:10])


if "DOCS" in globals():
    DOCS = polish(DOCS)
    for _name in ["FEATURES", "RULES", "WBS", "TESTS", "SOURCES", "API_ROWS", "SCREENS", "BACKLOG", "FINDINGS", "DATA_GROUPS"]:
        if _name in globals():
            globals()[_name] = polish(globals()[_name])
