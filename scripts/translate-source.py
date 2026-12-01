#!/usr/bin/env python3
"""Audit local translations or assemble an offline Simplified Chinese reader catalog."""

import argparse
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import re
import tempfile
import unicodedata


HAN = re.compile(r"[\u3400-\u9fff]")
FOREIGN_PROSE = re.compile(r"(?<![A-Za-z])(?:[A-Za-z]{2,}(?:[-'][A-Za-z]+)*[ \t]+){9,}[A-Za-z]{2,}")
MARKER = re.compile(
    r"<(?:unk|pad|bos|eos|/?s|\|[^<>]*\|)>|>>cmn_Hans<<|\\fn[^}]+|```|"
    r"(?i:ZXQ\s*\d+|\[X\d+\]|zho_Hans|eng_Latn)|\uFFFD|⁇"
    r"|^[\s➤]*(?:中文翻译[：:]|翻译如下|译文[：:]|Translation[：:]|保留以下(?:代码|技术)标识符)"
    r"|(?:^|\n)\s*(?:将[“\"][^”\"\n]+[”\"]翻译成[^\n]+\n|下列代码标识符保留原样)"
)
REFERENCE = re.compile(r"\b(?P<kind>figure|listing|table)\s*(?P<num>\d+\s*[-–−—]\s*\d+[a-z]?)\b", re.I)
URL = re.compile(r"(?:https?://|www\.)[^\s<>“”\[\]，。；）),]+[\w/#=]", re.I)
DIGIT = re.compile(r"(?<![A-Za-z0-9_])\d+(?:[.,]\d+)*(?![A-Za-z0-9_])")
PERCENT = re.compile(r"(?<![A-Za-z0-9_])(\d+(?:[.,]\d+)*)\s*(?:%|percent(?:age points?)?\b)", re.I)
MONEY = re.compile(r"([$£€¥])\s*(\d+(?:[.,]\d+)*)")
OPERATORS = re.compile(r"===|!==|==|!=|>=|<=|&&|\|\|")
CURRENCIES = {
    "$": r"\$|美元|美金|美分|US\s*dollars?|USD",
    "£": r"£|英镑|便士|GBP",
    "€": r"€|欧元|欧分|EUR",
    "¥": r"¥|元|日元|日圆|人民币|CNY|JPY",
}
IDENTIFIER = re.compile(
    r"\b(?:[A-Za-z][A-Za-z0-9]+_)+[A-Za-z0-9_]+\b"
    r"|\b[A-Za-z][A-Za-z0-9]*[a-z][A-Za-z0-9]*[A-Z][A-Za-z0-9]*\b"
    r"|\b[A-Z][a-zA-Z0-9_]+(?=\s*\(\)|\([A-Z][A-Za-z0-9_]*\))"
    r"|\b[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]+)+\b"
    r"|\b(?:CQRS|DDD|BBoM|ACID|CRUD|DTO|ORM|UML|SQL|NoSQL|HTTPS?|REST|RPC|SOAP|JSON|XML|HTML|"
    r"AMQP|MSMQ|WCF|WPF|LINQ|MVC|MVVM|NHibernate|NServiceBus|CQRS|ESB|SLA|BPMN|SDK)(?=s?\b)"
)
TYPED_IDENTIFIER = re.compile(
    r"\b(?:[Tt]he|[Aa]n?)\s+([A-Z][A-Za-z0-9_]+)\s+"
    r"(?:class|data type|entity|enum|field|interface|method|property|value object)(?:s)?\b"
)
GUID = re.compile(r"\b[0-9a-f]{8}\s*-\s*[0-9a-f]{4}\s*-\s*[0-9a-f]{4}\s*-\s*[0-9a-f]{4}\s*-\s*[0-9a-f]{12}\b", re.I)
NEG = re.compile(r"\b(?:not|no|never|none|neither|nor|cannot|without|unavailable|fail(?:s|ed)?)\b|n[’']t\b", re.I)
ZH_NEG = re.compile(r"[不未无勿没别免非否莫甭]|缺乏|缺少|失败|异常|避免|拒绝|阻止|防止|失去|禁止|独立于")
WEIGHT = {
    "empty": 10, "english_prose": 9, "foreign_prose": 6, "marker": 9, "identifier": 4, "guid": 9,
    "reference": 5, "currency": 5, "percent": 4, "number": 3, "url": 4,
    "operator": 4, "short": 3, "negation": 3, "qualifier": 3, "term": 3, "odd_tail": 2,
}
QUALIFIERS = {
    r"\bunless\b": r"除非|否则|如果不|未达到|未满足|无此条件",
    r"\bonly (?:when|if)\b": r"只有|仅|只在|才|方能|否则",
    r"\bnot necessarily\b": r"未必|不一定|不必然",
    r"\b(?:at least|no fewer than)\b": r"至少|不少于|不低于|大于等于|起码",
    r"\b(?:at most|no more than)\b": r"最多|至多|不多于|不超过|不高于|小于等于|只|仅",
    r"\bif not,? greater\b": r"甚至|不亚于|不低于|至少",
    r"\b(?:rather than|as opposed to)\b": r"而非|而不|不是|并非|改用|取代|代替|相对|区别于|忽视|放弃|比[^。！？]+更?好",
    r"\basynchronous(?:ly)?\b": r"异步|非同步|async",
    r"\bsynchronous(?:ly)?\b": r"(?<!非)同步|\bsynchronous\b",
}
DDD_TERMS = {
    r"\bbounded contexts?\b": r"限界上下文",
    r"\bubiquitous languages?\b": r"统一的?语言",
    r"\bvalue objects?\b": r"值对象",
    r"\baggregate roots?\b": r"聚合根",
    r"\bdomain services?\b": r"领域服务",
    r"\bapplication services?\b": r"应用服务",
    r"\bdomain events?\b": r"领域事件",
    r"\bevent sourcing\b": r"事件溯源",
    r"\bobject graphs?\b": r"对象图",
    r"\beventual consistency\b": r"最终一致性|最终达到一致",
    r"\banti-?corruption layers?\b": r"防腐层",
    r"\bunits? of work\b": r"工作单元",
}
CN_DIGITS = dict(zip("零〇一二三四五六七八九两", (0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 2), strict=True))
CN_UNITS = {"十": 10, "百": 100, "千": 1_000, "万": 10_000, "亿": 100_000_000}


def normalize(text):
    text = unicodedata.normalize("NFKC", text).replace("‐", "-").replace("−", "-").replace("–", "-").replace("—", "-")
    return re.sub(r"(https?://)\s+", r"\1", text, flags=re.I)


def decimals(text):
    values = set()
    raw = DIGIT.findall(text)
    for item in raw:
        try:
            values.add(Decimal(item.replace(",", "")))
        except InvalidOperation:
            continue
    for item in re.findall("[零〇一二两三四五六七八九十百千万亿]+", text):
        if all(c in CN_DIGITS for c in item):
            values.add(Decimal("".join(str(CN_DIGITS[c]) for c in item)))
            continue
        total, section, digit = 0, 0, 0
        for character in item:
            if character in CN_DIGITS:
                digit = CN_DIGITS[character]
            elif CN_UNITS[character] < 10_000:
                section += (digit or 1) * CN_UNITS[character]
                digit = 0
            else:
                total += (section + digit or 1) * CN_UNITS[character]
                section = digit = 0
        values.add(Decimal(total + section + digit))
    return values


def percent_values(text):
    result = {Decimal(match.replace(",", "")) for match in PERCENT.findall(text)}
    for value in re.findall(r"百分之\s*([\d.,一二两三四五六七八九十百零]+)", text):
        result |= decimals(value.strip(".,"))
    return result


def literal_key(text):
    return re.sub(r"\s+", "", normalize(text))


def audit_one(source, translation):
    result = defaultdict(list)
    if not translation.strip():
        return {"empty": [True]}
    source = normalize(source)
    translation = normalize(translation)
    han = len(HAN.findall(translation))
    prose = URL.sub("", GUID.sub("", source))
    words = len(re.findall(r"[A-Za-z]+", prose))
    if not han and words >= 5:
        result["english_prose"].append(True)
    foreign = FOREIGN_PROSE.search(URL.sub("", translation))
    if foreign and foreign.group() not in source:
        result["foreign_prose"].append(foreign.group())
    matches = MARKER.findall(translation)
    if matches:
        result["marker"].extend(matches)
    if words >= 16 and han / words < 0.64:
        result["short"].append(round(han / words, 2))

    flags_from_source = source
    # Numeric punctuation inside GUIDs, URL paths and versioned identifiers has its own check.
    target_literals = literal_key(translation)
    for key, pattern in (("url", URL), ("guid", GUID)):
        for literal in pattern.findall(flags_from_source):
            if literal_key(literal) not in target_literals:
                result[key].append(literal)
        flags_from_source = pattern.sub(" ", flags_from_source)
    identifiers = IDENTIFIER.findall(flags_from_source) + TYPED_IDENTIFIER.findall(flags_from_source)
    for identifier in dict.fromkeys(identifiers):
        if identifier == "e.g" or identifier.lower() in ("i.e", "u.s", "u.k", "p.m", "a.m"):
            continue
        if identifier not in target_literals:
            result["identifier"].append(identifier)
    source_operators = set(OPERATORS.findall(flags_from_source))
    target_operators = set(OPERATORS.findall(translation))
    for operator in sorted(source_operators - target_operators):
        result["operator"].append(operator)
    for match in REFERENCE.finditer(flags_from_source):
        label = match["kind"].lower()
        number = literal_key(match["num"])
        heading = {"figure": "图", "table": "表", "listing": "清单|代码|列表"}[label]
        if not re.search(rf"(?:{heading}|{label})\s*{re.escape(number)}(?![0-9a-z])", target_literals, re.I):
            result["reference"].append(match.group())
    source_vals = decimals(flags_from_source)
    target_vals = decimals(translation)
    lost_values = source_vals - target_vals
    if lost_values:
        result["number"].extend(str(value) for value in sorted(lost_values))
    try:
        lost_percent = percent_values(flags_from_source) - percent_values(translation)
    except InvalidOperation:
        lost_percent = set()
    if lost_percent:
        result["percent"].extend(str(value) for value in sorted(lost_percent))
    for symbol, value in MONEY.findall(flags_from_source):
        if not re.search(CURRENCIES[symbol], translation, re.I):
            result["currency"].append(f"{symbol}{value}")
    if words >= 7 and NEG.search(flags_from_source) and not ZH_NEG.search(translation):
        result["negation"].append(True)
    for source_phrase, target_phrase in QUALIFIERS.items():
        found = re.search(source_phrase, flags_from_source, re.I)
        if found and not re.search(target_phrase, translation):
            result["qualifier"].append(found.group())
    for source_term, target_term in DDD_TERMS.items():
        found = re.search(source_term, flags_from_source, re.I)
        if found and not re.search(target_term, translation):
            result["term"].append(found.group())
    if re.search(r"[，；、,;:\uFF1A]\s*[。？！!?]", translation) or re.search(r"[，；、,;:\uFF1A]$", translation) and re.search(r"[.!?][”'\"]?$", source):
        result["odd_tail"].append(True)
    return dict(result)


def read_map(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or any(not isinstance(value, str) for value in data.values()):
        raise ValueError(f"{path} must be an ID-to-string map")
    return data


def read_source(path):
    rows = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(rows, list):
        raise ValueError(f"{path} must contain a list of source records")
    entries = {}
    for row in rows:
        identifier, english = row["id"], row["en"]
        if identifier in entries:
            raise ValueError(f"Duplicate source ID {identifier}")
        if hashlib.sha256(english.encode("utf-8")).hexdigest() != identifier:
            raise ValueError(f"Source digest mismatch for {identifier}")
        entries[identifier] = english
    if not entries:
        raise ValueError(f"{path} has no source records")
    return entries


def page_occurrences(path):
    occurrences = defaultdict(list)
    if path:
        for page, blocks in json.loads(path.read_text(encoding="utf-8")).items():
            for index, block in enumerate(blocks):
                if block.get("id"):
                    occurrences[block["id"]].append(f"{page}:{index}")
    return occurrences


def audit_catalog(source, translations, pages, excluded):
    occurrences = page_occurrences(pages)
    flags = Counter()
    findings = []
    seen = (source.keys() & translations.keys()) - excluded
    for identifier, en in source.items():
        if identifier not in seen:
            continue
        zh = translations[identifier]
        diff = audit_one(en, zh)
        if diff:
            flags.update(diff.keys())
            findings.append({
                "id": identifier,
                "pages": occurrences[identifier],
                "score": sum(len(values) * WEIGHT[key] for key, values in diff.items()),
                "flags": diff,
                "en": en,
                "zh": zh,
            })
    return {
        "matched": len(seen),
        "totalSource": len(source),
        "excludedTranslations": len(source.keys() & excluded & translations.keys()),
        "missingTranslations": len(source.keys() - translations.keys() - excluded),
        "flagged": len(findings),
        "categories": flags,
        "findings": sorted(findings, key=lambda item: -item["score"]),
    }


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
            temporary = Path(handle.name)
            json.dump(value, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        temporary.chmod(0o644)
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def assemble(source, machine, reviewed):
    unexpected = machine.keys() - source.keys()
    if unexpected:
        raise ValueError(f"{len(unexpected)} machine IDs are outside the active reader source")
    merged = {**machine, **reviewed}
    missing = source.keys() - merged.keys()
    if missing:
        raise ValueError(f"Missing {len(missing)} active reader IDs, including {min(missing)}")
    catalog = {}
    for identifier, english in source.items():
        translation = merged[identifier].strip()
        if not HAN.search(translation) or MARKER.search(translation):
            raise ValueError(f"Unusable Chinese translation for {identifier}")
        if "`" not in english:
            translation = re.sub(r"`([^`\n]+)`", r"\1", translation)
        catalog[identifier] = translation
    return catalog


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    audit = commands.add_parser("audit", help="report potential omissions in a partial or full catalog")
    audit.add_argument("source", type=Path, help="English source records")
    audit.add_argument("translation", type=Path, help="ID-to-Chinese candidate map")
    audit.add_argument("report", type=Path, help="audit report JSON")
    audit.add_argument("--pages", type=Path, help="optional source blocks grouped by printed page")
    audit.add_argument("--exclude", type=Path, action="append", default=[], help="ignore IDs listed in this map")
    assembly = commands.add_parser("assemble", help="verify coverage and write the reader catalog")
    assembly.add_argument("source", type=Path, help="exact active reader source records")
    assembly.add_argument("translation", type=Path, help="local machine translation map")
    assembly.add_argument("catalog", type=Path, help="destination ID-to-Chinese map")
    assembly.add_argument(
        "--reviewed", type=Path, action="append", default=[], help="overlay reviewed values, in precedence order"
    )
    assembly.add_argument("--simplify", action="store_true", help="normalize output with locally installed OpenCC t2s")
    args = parser.parse_args()
    source = read_source(args.source)
    translations = read_map(args.translation)
    if args.command == "audit":
        excluded = set().union(*(read_map(path) for path in args.exclude))
        report = audit_catalog(source, translations, args.pages, excluded)
        write_json(args.report, report)
        print({key: value for key, value in report.items() if key != "findings"})
    else:
        reviewed = {}
        for path in args.reviewed:
            reviewed.update(read_map(path))
        if args.simplify:
            from opencc import OpenCC

            simplify = OpenCC("t2s").convert
            translations = {identifier: simplify(text) for identifier, text in translations.items()}
            reviewed = {identifier: simplify(text) for identifier, text in reviewed.items()}
        catalog = assemble(source, translations, reviewed)
        write_json(args.catalog, catalog)
        print(f"Wrote {len(catalog)} Simplified Chinese reader translations.")


if __name__ == "__main__":
    main()
