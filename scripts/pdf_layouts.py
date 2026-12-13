"""PDF layout renderers for the MarginGuard sample corpus.

Every document is drawn with low-level canvas primitives so each carrier's
paperwork can look like it came out of a different back office. The text that
appears here is the text the audit engine quotes back as evidence, so it is
kept in sync with the structured fixtures in generate_documents.py.
"""

from __future__ import annotations

import math
import random
from datetime import datetime

from reportlab.lib.colors import Color, HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

PAGE_W, PAGE_H = letter

DRIVER_INSTRUCTIONS = (
    "Check in at the guard gate with the pickup number. Photograph the signed POD at delivery and send it "
    "before leaving the receiver. Seal the trailer at pickup and record the seal number on the BOL. "
    "Call dispatch on (713) 555-0148 for any delay over 30 minutes. Do not re-broker or assign this load."
)

INK = HexColor("#12100d")
GREY = HexColor("#5d574d")
LIGHT = HexColor("#d8d2c4")
NAVY = HexColor("#132030")


def money(cents: int) -> str:
    return f"${cents / 100:,.2f}"


def _fit(c: canvas.Canvas, text: str, font: str, size: float, max_w: float) -> None:
    """Draw text, shrinking it until it fits max_w."""
    while size > 4:
        if c.stringWidth(text, font, size) <= max_w:
            break
        size -= 0.4
    c.setFont(font, size)
    c.drawString(c.x, c.y, text)


def _wrap(text: str, font: str, size: float, width: float) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if _str_width(candidate, font, size) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def _str_width(text: str, font: str, size: float) -> float:
    from reportlab.pdfbase.pdfmetrics import stringWidth

    return stringWidth(text, font, size)


def _paragraph(c, text, x, y, width, font="Helvetica", size=7.4, leading=9.6, color=GREY):
    c.setFillColor(color)
    for line in _wrap(text, font, size, width):
        c.setFont(font, size)
        c.drawString(x, y, line)
        y -= leading
    return y


def _label(c, x, y, text, size=6.4, color=GREY, font="Helvetica-Bold"):
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawString(x, y, text.upper())
    c.setFillColor(INK)


def _field(c, x, y, label, value, size=7.6, value_font="Helvetica"):
    _label(c, x, y, label)
    c.setFillColor(INK)
    c.setFont(value_font, size)
    c.drawString(x, y - 9, value)


def pretty_date(iso: str) -> str:
    return datetime.fromisoformat(iso).strftime("%b %d, %Y")


def pretty_time(iso: str | None) -> str:
    if not iso:
        return ""
    return datetime.fromisoformat(iso).strftime("%H:%M")


def daypart(iso: str | None) -> str:
    if not iso:
        return ""
    return datetime.fromisoformat(iso).strftime("%a %b %d")


# --------------------------------------------------------------------------
# Rate confirmation
# --------------------------------------------------------------------------


def draw_rate_con(c: canvas.Canvas, load: dict, style: int) -> None:
    broker = load["broker"]
    carrier = load["carrier"]
    rc = load["rate_con"]
    terms = rc["terms"]

    if style == 1:
        _rate_con_compact(c, load, broker, carrier, rc, terms)
    elif style == 2:
        _rate_con_letterhead(c, load, broker, carrier, rc, terms)
    else:
        _rate_con_standard(c, load, broker, carrier, rc, terms)


def _rc_terms_text(load: dict) -> list[tuple[str, str]]:
    rc = load["rate_con"]
    terms = rc["terms"]
    rows: list[tuple[str, str]] = []
    detention = terms.get("detention")
    if detention:
        rows.append(("Detention", detention["clause"]))
    rows.append(("Layover", f"{money(terms['layover_cents'])} per day, documented and pre-approved." if terms.get("layover_cents") else "Not authorised."))
    rows.append(("TONU", f"{money(terms['tonu_cents'])} if cancelled after dispatch." if terms.get("tonu_cents") else "Not authorised."))
    if terms.get("lumper_cap_cents"):
        rows.append(("Lumper", f"Reimbursed up to {money(terms['lumper_cap_cents'])} against an itemised facility receipt."))
    else:
        rows.append(("Lumper", "Not authorised — no lumper on this load."))
    rows.append(("Liftgate", "Authorised on this confirmation." if terms.get("liftgate_authorised") else "NOT authorised — dock-level facility, no liftgate required."))
    rows.append(("Extra stop", f"{money(terms['extra_stop_cents'])} per stop." if terms.get("extra_stop_cents") else "None scheduled."))
    return rows


def _rate_con_standard(c, load, broker, carrier, rc, terms) -> None:
    c.setFillColor(NAVY)
    c.rect(0, PAGE_H - 96, PAGE_W, 96, stroke=0, fill=1)
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 17)
    c.drawString(48, PAGE_H - 44, broker["name"])
    c.setFont("Helvetica", 7.6)
    c.setFillColor(HexColor("#c8d0d9"))
    c.drawString(48, PAGE_H - 58, f"{broker['address']}  ·  MC {broker['mc']}  ·  USDOT {broker['dot']}")
    c.drawString(48, PAGE_H - 70, f"{broker['phone']}  ·  {broker['email']}")
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 13)
    c.drawRightString(PAGE_W - 48, PAGE_H - 44, "RATE CONFIRMATION")
    c.setFont("Courier-Bold", 12)
    c.drawRightString(PAGE_W - 48, PAGE_H - 66, f"LOAD {load['load']}")
    c.setFont("Helvetica", 7)
    c.setFillColor(HexColor("#c8d0d9"))
    c.drawRightString(PAGE_W - 48, PAGE_H - 80, f"Issued {pretty_date(rc['issued'])} · Revision {rc['revision']}")

    y = PAGE_H - 124
    _field(c, 48, y, "Carrier", carrier["name"])
    _field(c, 48, y - 26, "Authority", f"MC {carrier['mc']}  ·  USDOT {carrier['dot']}")
    _field(c, 48, y - 52, "Dispatcher", carrier["dispatcher"])
    _field(c, 300, y, "Equipment", load["equipment"])
    _field(c, 300, y - 26, "Commodity", load["commodity"])
    _field(c, 300, y - 52, "Weight / pieces", f"{load['weight']:,} lb  ·  {load['pallets']} pallets")
    if load.get("temp"):
        _field(c, 300, y - 78, "Temperature", load["temp"])

    # Stops
    y = PAGE_H - 232
    c.setFillColor(HexColor("#f2efe8"))
    c.rect(48, y - 4, PAGE_W - 96, 16, stroke=0, fill=1)
    _label(c, 54, y + 1, "Stop  ·  facility  ·  address  ·  appointment  ·  reference", size=6.6)
    y -= 24
    for stop in load["stops"]:
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.4)
        c.drawString(54, y, f"{stop['sequence']}  {stop['type'].upper()}")
        c.setFont("Helvetica", 8.4)
        c.drawString(120, y, stop["facility"])
        c.setFillColor(GREY)
        c.setFont("Helvetica", 7.4)
        c.drawString(120, y - 10, f"{stop['address']}, {stop['city']}, {stop['state']} {stop['zip']}")
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 7.6)
        c.drawString(360, y, daypart(stop["appointment"]))
        c.setFont("Helvetica", 7.6)
        c.drawString(360, y - 10, f"Appointment {pretty_time(stop['appointment'])}")
        c.setFont("Helvetica", 7)
        c.setFillColor(GREY)
        c.drawString(472, y, f"Ref {stop['reference']}")
        y -= 32

    # Money box
    y -= 8
    c.setStrokeColor(LIGHT)
    c.setLineWidth(0.8)
    c.rect(48, y - 54, PAGE_W - 96, 54, stroke=1, fill=0)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(58, y - 16, "LINEHAUL")
    c.setFont("Helvetica", 8)
    c.drawString(58, y - 30, "All-in rate, fuel included" if rc["fuel_included"] else "Linehaul")
    c.setFont("Helvetica-Bold", 8)
    c.drawString(300, y - 16, "TOTAL TO CARRIER")
    c.setFont("Helvetica", 7)
    c.setFillColor(GREY)
    c.drawString(300, y - 30, f"Net {rc['payment_days']} after signed POD and invoice")
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 15)
    c.drawRightString(PAGE_W - 58, y - 34, money(rc["linehaul_cents"]))

    # Accessorial grid
    y -= 74
    _label(c, 48, y, "Accessorial terms for this load")
    y -= 6
    rows = _rc_terms_text(load)
    c.setFont("Helvetica", 7.2)
    for name, text in rows:
        c.setStrokeColor(HexColor("#eae5da"))
        c.line(48, y, PAGE_W - 48, y)
        y -= 11
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 7.2)
        c.drawString(52, y, name)
        c.setFillColor(GREY)
        end_y = _paragraph(c, text, 130, y, PAGE_W - 190, size=7.2, leading=8.6)
        y = min(y, end_y) - 3
        y -= 4

    # Terms paragraph
    y -= 4
    c.setStrokeColor(LIGHT)
    c.line(48, y, PAGE_W - 48, y)
    y -= 12
    _label(c, 48, y, "Conditions", size=6.4)
    y -= 10
    y = _paragraph(c, load["terms_paragraph"], 48, y, PAGE_W - 96, size=6.8, leading=8.4)

    # Driver instructions
    y -= 10
    c.setStrokeColor(HexColor("#eae5da"))
    c.line(48, y, PAGE_W - 48, y)
    y -= 12
    _label(c, 48, y, "Driver instructions", size=6.4)
    y -= 10
    y = _paragraph(c, DRIVER_INSTRUCTIONS, 48, y, PAGE_W - 96, size=6.8, leading=8.4)

    # Signature
    y = max(y - 22, 58)
    c.setStrokeColor(INK)
    c.setLineWidth(0.6)
    c.line(48, y, 250, y)
    c.line(330, y, 520, y)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.6)
    c.drawString(48, y - 9, f"Carrier signature — {load['carrier']['signer']}")
    c.drawString(330, y - 9, "Northbridge Freight Solutions — authorised")

    c.setFont("Helvetica", 6)
    c.setFillColor(HexColor("#9b948a"))
    c.drawString(48, 32, f"Northbridge Freight Solutions LLC · Load {load['load']} · rate confirmation rev {rc['revision']} · page 1 of 1")


def _rate_con_compact(c, load, broker, carrier, rc, terms) -> None:
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(40, PAGE_H - 46, broker["name"].upper())
    c.setFont("Courier", 7)
    c.drawString(40, PAGE_H - 57, f"MC {broker['mc']} / USDOT {broker['dot']} / {broker['phone']}")
    c.setFont("Courier-Bold", 10)
    c.drawRightString(PAGE_W - 40, PAGE_H - 46, "RATE CONFIRMATION")
    c.setFont("Courier", 7)
    c.drawRightString(PAGE_W - 40, PAGE_H - 57, f"LOAD#{load['load']}   REV {rc['revision']}   {pretty_date(rc['issued'])}")
    c.setLineWidth(1.5)
    c.line(40, PAGE_H - 66, PAGE_W - 40, PAGE_H - 66)

    y = PAGE_H - 88
    left = [
        ("CARRIER", carrier["name"]),
        ("MOTOR CARRIER", f"MC-{carrier['mc']}  DOT-{carrier['dot']}"),
        ("DISPATCH", carrier["dispatcher"]),
    ]
    right = [
        ("EQUIPMENT", load["equipment"]),
        ("COMMODITY", load["commodity"]),
        ("WEIGHT/PCS", f"{load['weight']:,} LB / {load['pallets']} PLT"),
    ]
    for i, (label, value) in enumerate(left):
        _label(c, 40, y - i * 22, label, size=6, color=HexColor("#7a7266"), font="Courier-Bold")
        c.setFont("Courier", 8)
        c.setFillColor(INK)
        c.drawString(40, y - i * 22 - 10, value.upper())
    for i, (label, value) in enumerate(right):
        _label(c, 320, y - i * 22, label, size=6, color=HexColor("#7a7266"), font="Courier-Bold")
        c.setFont("Courier", 8)
        c.setFillColor(INK)
        c.drawString(320, y - i * 22 - 10, value.upper())

    y = PAGE_H - 168
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 7)
    c.drawString(40, y, "STOP  TYPE      FACILITY / ADDRESS                                   APPT")
    c.setLineWidth(0.5)
    c.line(40, y - 4, PAGE_W - 40, y - 4)
    y -= 18
    for stop in load["stops"]:
        c.setFont("Courier", 7.6)
        c.drawString(40, y, f"{stop['sequence']}     {stop['type'][:6].upper()}")
        c.drawString(100, y, f"{stop['facility'][:44]}")
        c.drawString(340, y, f"{daypart(stop['appointment'])} {pretty_time(stop['appointment'])}")
        c.setFont("Courier", 6.6)
        c.setFillColor(GREY)
        c.drawString(100, y - 9, f"{stop['address'][:38]}, {stop['city']} {stop['state']} {stop['zip']}  ref {stop['reference']}")
        c.setFillColor(INK)
        y -= 26

    y -= 6
    c.setLineWidth(1)
    c.line(40, y, PAGE_W - 40, y)
    c.setFont("Courier-Bold", 9)
    c.drawString(40, y - 16, "LINEHAUL (ALL-IN)" if rc["fuel_included"] else "LINEHAUL")
    c.drawRightString(PAGE_W - 40, y - 16, money(rc["linehaul_cents"]))
    c.setFont("Courier", 6.6)
    c.setFillColor(GREY)
    c.drawString(40, y - 27, f"NET {rc['payment_days']} FROM SIGNED POD + INVOICE. FUEL {'INCLUDED' if rc['fuel_included'] else 'SEPARATE'}.")
    c.setFillColor(INK)
    y -= 46

    c.setFont("Courier-Bold", 7)
    c.drawString(40, y, "ACCESSORIAL TERMS")
    y -= 14
    for name, text in _rc_terms_text(load):
        c.setFont("Courier-Bold", 7.2)
        c.drawString(40, y, name.upper())
        y = _paragraph(c, text, 140, y, PAGE_W - 180, font="Courier", size=7, leading=8.6) - 4
    y -= 4
    c.setLineWidth(0.5)
    c.line(40, y, PAGE_W - 40, y)
    y -= 12
    y = _paragraph(c, load["terms_paragraph"], 40, y, PAGE_W - 80, font="Courier", size=6.4, leading=8)

    y -= 10
    c.setLineWidth(0.5)
    c.line(40, y, PAGE_W - 40, y)
    y -= 12
    _label(c, 40, y, "DRIVER INSTRUCTIONS", size=6, color=HexColor("#7a7266"), font="Courier-Bold")
    y -= 10
    y = _paragraph(c, DRIVER_INSTRUCTIONS, 40, y, PAGE_W - 80, font="Courier", size=6.4, leading=8)

    c.setStrokeColor(INK)
    c.line(40, 70, 240, 70)
    c.line(330, 70, 520, 70)
    c.setFont("Courier", 6.4)
    c.setFillColor(GREY)
    c.drawString(40, 61, f"CARRIER SIGNATURE / {load['carrier']['signer'].upper()}")
    c.drawString(330, 61, "BROKER AUTHORISED SIGNATURE")


def _rate_con_letterhead(c, load, broker, carrier, rc, terms) -> None:
    c.setFillColor(INK)
    c.setFont("Times-Bold", 19)
    c.drawCentredString(PAGE_W / 2, PAGE_H - 58, broker["name"])
    c.setFont("Times-Italic", 8)
    c.setFillColor(GREY)
    c.drawCentredString(PAGE_W / 2, PAGE_H - 72, broker["address"] + "   ·   MC " + broker["mc"] + "   ·   USDOT " + broker["dot"])
    c.setLineWidth(1.2)
    c.line(48, PAGE_H - 82, PAGE_W - 48, PAGE_H - 82)
    c.setLineWidth(0.4)
    c.line(48, PAGE_H - 86, PAGE_W - 48, PAGE_H - 86)

    c.setFillColor(INK)
    c.setFont("Times-Bold", 11)
    c.drawString(48, PAGE_H - 110, "Rate Confirmation")
    c.setFont("Times-Roman", 9)
    c.drawRightString(PAGE_W - 48, PAGE_H - 110, f"Load {load['load']}  ·  {pretty_date(rc['issued'])}  ·  rev {rc['revision']}")

    y = PAGE_H - 136
    c.setFont("Times-Roman", 8.6)
    c.drawString(48, y, f"Carrier: {carrier['name']} (MC {carrier['mc']}, USDOT {carrier['dot']})")
    c.drawString(48, y - 13, f"Dispatch: {carrier['dispatcher']}")
    c.drawString(330, y, f"Equipment: {load['equipment']}")
    c.drawString(330, y - 13, f"Commodity: {load['commodity']}")

    y -= 40
    c.setFont("Times-Bold", 9)
    c.drawString(48, y, "Routing and appointments")
    y -= 16
    c.setFont("Times-Roman", 8.4)
    for stop in load["stops"]:
        c.drawString(48, y, f"{stop['sequence']}. {stop['type'].title()} — {stop['facility']}")
        c.setFont("Times-Italic", 8)
        c.setFillColor(GREY)
        c.drawString(64, y - 11, f"{stop['address']}, {stop['city']}, {stop['state']} {stop['zip']}")
        c.drawRightString(PAGE_W - 48, y, f"{daypart(stop['appointment'])}, {pretty_time(stop['appointment'])} appt")
        c.setFillColor(INK)
        c.setFont("Times-Roman", 8.4)
        y -= 28

    y -= 4
    c.setLineWidth(0.6)
    c.line(48, y, PAGE_W - 48, y)
    y -= 18
    c.setFont("Times-Bold", 9)
    c.drawString(48, y, "Rate")
    c.setFont("Times-Roman", 8.4)
    c.drawString(48, y - 14, "Linehaul, all-in with fuel" if rc["fuel_included"] else "Linehaul")
    c.setFont("Times-Bold", 12)
    c.drawRightString(PAGE_W - 48, y - 14, money(rc["linehaul_cents"]))

    y -= 42
    c.setFont("Times-Bold", 9)
    c.drawString(48, y, "Accessorial terms")
    y -= 16
    for name, text in _rc_terms_text(load):
        c.setFont("Times-Bold", 7.8)
        c.drawString(48, y, name + ".")
        y = _paragraph(c, text, 120, y, PAGE_W - 170, font="Times-Roman", size=7.8, leading=9.4) - 3

    y -= 6
    c.setLineWidth(0.4)
    c.line(48, y, PAGE_W - 48, y)
    y -= 14
    y = _paragraph(c, load["terms_paragraph"], 48, y, PAGE_W - 96, font="Times-Roman", size=7.2, leading=9)

    y -= 10
    c.setLineWidth(0.4)
    c.line(48, y, PAGE_W - 48, y)
    y -= 14
    c.setFont("Times-Bold", 8)
    c.setFillColor(INK)
    c.drawString(48, y, "Driver instructions")
    _paragraph(c, DRIVER_INSTRUCTIONS, 48, y - 12, PAGE_W - 96, font="Times-Roman", size=7.2, leading=9)

    c.setFont("Times-Italic", 8)
    c.setFillColor(GREY)
    c.drawString(48, 64, f"Accepted for {carrier['name']}: ______________________________  {load['carrier']['signer']}")
    c.drawRightString(PAGE_W - 48, 64, "For Northbridge Freight Solutions")


# --------------------------------------------------------------------------
# Carrier invoice
# --------------------------------------------------------------------------


def draw_invoice(c: canvas.Canvas, load: dict, style: int) -> None:
    invoice = load["invoice"]
    carrier = load["carrier"]
    accent = HexColor(carrier["accent"])

    if style == 1:
        _invoice_plain(c, load, invoice, carrier, accent)
    elif style == 2:
        _invoice_factored(c, load, invoice, carrier, accent)
    else:
        _invoice_banded(c, load, invoice, carrier, accent)


def _invoice_lines_table(c, invoice, y, top=48, width=PAGE_W - 96, font="Helvetica", money_font="Courier"):
    c.setFillColor(HexColor("#f1eee7"))
    c.rect(top, y - 4, width, 14, stroke=0, fill=1)
    c.setFillColor(GREY)
    c.setFont(font + "-Bold" if font != "Courier" else "Courier-Bold", 6.4)
    c.drawString(top + 6, y, "DESCRIPTION")
    c.drawRightString(top + width - 150, y, "QTY")
    c.drawRightString(top + width - 60, y, "RATE")
    c.drawRightString(top + width - 6, y, "AMOUNT")
    y -= 18
    for line in invoice["lines"]:
        c.setFillColor(INK)
        c.setFont(font + "-Bold" if font != "Courier" else "Courier-Bold", 7.8)
        c.drawString(top + 6, y, line["description"])
        c.setFont(font, 7.4)
        c.setFillColor(GREY)
        qty = f"{line['quantity']:g} {line['unit']}" if line["unit"] != "flat" else "flat"
        c.drawRightString(top + width - 150, y, qty)
        c.drawRightString(top + width - 60, y, money(line["rate_cents"]) if line["rate_cents"] else "—")
        c.setFillColor(INK)
        c.setFont(money_font + "-Bold" if money_font == "Courier" else "Helvetica-Bold", 7.8)
        c.drawRightString(top + width - 6, y, money(line["amount_cents"]))
        if line.get("note"):
            c.setFillColor(GREY)
            c.setFont(font + "-Oblique" if font != "Courier" else "Courier-Oblique", 6.2)
            c.drawString(top + 6, y - 8, line["note"])
        c.setStrokeColor(HexColor("#e8e3d8"))
        c.setLineWidth(0.4)
        c.line(top, y - 12, top + width, y - 12)
        y -= 24 if line.get("note") else 18
    return y


def _invoice_banded(c, load, invoice, carrier, accent) -> None:
    c.setFillColor(accent)
    c.rect(0, PAGE_H - 104, PAGE_W, 104, stroke=0, fill=1)
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 18)
    c.drawString(48, PAGE_H - 46, carrier["name"].upper())
    c.setFont("Helvetica", 7.4)
    c.drawString(48, PAGE_H - 60, f"MC {carrier['mc']} · USDOT {carrier['dot']} · {carrier['city']}")
    c.setFont("Helvetica-Bold", 12)
    c.drawRightString(PAGE_W - 48, PAGE_H - 46, "FREIGHT INVOICE")
    c.setFont("Courier-Bold", 10)
    c.drawRightString(PAGE_W - 48, PAGE_H - 62, invoice["number"])
    c.setFont("Helvetica", 7.2)
    c.drawRightString(PAGE_W - 48, PAGE_H - 74, f"Invoice date {pretty_date(invoice['date'])}")

    y = PAGE_H - 128
    _field(c, 48, y, "Bill to", "Northbridge Freight Solutions LLC")
    _field(c, 48, y - 24, "Remit to", invoice.get("remit_to") or carrier["name"])
    _field(c, 300, y, "Load / PRO", load["load"])
    _field(c, 300, y - 24, "BOL", load["bol"])
    _field(c, 300, y - 48, "Delivery", pretty_date(load["stops"][-1]["appointment"]))

    y = PAGE_H - 210
    c.setFillColor(accent)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(48, y, "CHARGES")
    y = _invoice_lines_table(c, invoice, y - 12)

    y -= 8
    c.setStrokeColor(accent)
    c.setLineWidth(1)
    c.line(PAGE_W - 268, y, PAGE_W - 48, y)
    c.setFont("Helvetica", 8)
    c.setFillColor(GREY)
    c.drawString(PAGE_W - 268, y - 16, "Total due")
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 15)
    c.drawRightString(PAGE_W - 48, y - 17, money(invoice["total_cents"]))
    c.setFont("Helvetica", 6.8)
    c.setFillColor(GREY)
    c.drawString(PAGE_W - 268, y - 30, f"Net {load['rate_con']['payment_days']} from invoice date")
    c.drawRightString(PAGE_W - 48, y - 30, f"Due {pretty_date(invoice['due'])}")

    y -= 46
    c.setStrokeColor(HexColor("#e8e3d8"))
    c.setLineWidth(0.6)
    c.line(48, y, PAGE_W - 48, y)
    y -= 14
    _label(c, 48, y, "Remittance", size=6)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 7)
    c.drawString(48, y - 11, f"Pay to {invoice.get('remit_to') or carrier['name']} · reference {invoice['number']} on the remittance advice.")
    c.drawString(48, y - 22, "ACH / wire details on file with the broker's AP desk. Quick pay available on request.")

    y -= 46
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.8)
    c.drawString(48, y, f"Questions: {carrier['ap_contact']} · {carrier['ap_email']} · {carrier['phone']}")
    c.drawString(48, y - 11, "Supporting documents: signed BOL / POD attached, detention records as noted.")
    c.setFont("Helvetica-Oblique", 6.4)
    c.drawString(48, 44, f"{carrier['name']} · {invoice['number']} · page 1 of 1")


def _invoice_plain(c, load, invoice, carrier, accent) -> None:
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 12)
    c.drawString(48, PAGE_H - 52, carrier["name"].upper())
    c.setFont("Courier", 7)
    c.drawString(48, PAGE_H - 64, f"MC {carrier['mc']}   USDOT {carrier['dot']}   {carrier['city']}")
    c.setFont("Courier-Bold", 11)
    c.drawRightString(PAGE_W - 48, PAGE_H - 52, "INVOICE")
    c.setFont("Courier", 8)
    c.drawRightString(PAGE_W - 48, PAGE_H - 64, invoice["number"])
    c.setLineWidth(0.8)
    c.line(48, PAGE_H - 74, PAGE_W - 48, PAGE_H - 74)

    y = PAGE_H - 96
    c.setFont("Courier", 7.4)
    for label, value in [
        ("BILL TO", "NORTHBRIDGE FREIGHT SOLUTIONS LLC / HOUSTON TX"),
        ("LOAD", load["load"]),
        ("BOL", load["bol"]),
        ("INVOICE DATE", pretty_date(invoice["date"])),
        ("TERMS", f"NET {load['rate_con']['payment_days']}"),
    ]:
        c.setFillColor(GREY)
        c.drawString(48, y, label)
        c.setFillColor(INK)
        c.drawString(150, y, value)
        y -= 13

    y -= 10
    y = _invoice_lines_table(c, invoice, y, font="Courier", money_font="Courier")
    y -= 6
    c.setLineWidth(0.8)
    c.line(PAGE_W - 250, y, PAGE_W - 48, y)
    c.setFont("Courier-Bold", 11)
    c.drawString(PAGE_W - 250, y - 16, "TOTAL")
    c.drawRightString(PAGE_W - 48, y - 16, money(invoice["total_cents"]))
    c.setFont("Courier", 7)
    c.setFillColor(GREY)
    c.drawString(PAGE_W - 250, y - 28, f"DUE {pretty_date(invoice['due'])}")
    c.drawString(48, 60, f"REMIT: {invoice.get('remit_to') or carrier['name']}")
    c.drawString(48, 49, f"AP: {carrier['ap_contact']} / {carrier['ap_email']}")
    c.drawString(48, 38, "ATTACHMENTS: SIGNED POD, FACILITY TIME RECORD")


def _invoice_factored(c, load, invoice, carrier, accent) -> None:
    c.setFillColor(HexColor("#ffffff"))
    c.setStrokeColor(accent)
    c.setLineWidth(3)
    c.line(48, PAGE_H - 40, 48, PAGE_H - 96)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 16)
    c.drawString(62, PAGE_H - 58, carrier["name"])
    c.setFont("Helvetica", 7.2)
    c.setFillColor(GREY)
    c.drawString(62, PAGE_H - 70, f"{carrier['city']}  ·  MC {carrier['mc']}  ·  USDOT {carrier['dot']}")
    c.setFillColor(accent)
    c.setFont("Helvetica-Bold", 9)
    c.drawRightString(PAGE_W - 48, PAGE_H - 58, "INVOICE")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 10)
    c.drawRightString(PAGE_W - 48, PAGE_H - 72, invoice["number"])
    c.setFont("Helvetica", 7.2)
    c.setFillColor(GREY)
    c.drawRightString(PAGE_W - 48, PAGE_H - 84, pretty_date(invoice["date"]))

    # Factoring notice box
    c.setFillColor(HexColor("#f7f4ed"))
    c.rect(48, PAGE_H - 150, PAGE_W - 96, 40, stroke=0, fill=1)
    c.setFillColor(accent)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(56, PAGE_H - 122, "NOTICE OF ASSIGNMENT")
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.8)
    c.drawString(56, PAGE_H - 134, f"Payment has been assigned to {carrier.get('factor', 'the carrier factor')}. Remit to {carrier.get('factor', 'the carrier factor')}, "
                                   "and include the invoice number on remittance.")
    c.drawString(56, PAGE_H - 144, "This assignment is effective on the invoice date. Questions on this invoice go to the carrier AP contact below.")

    y = PAGE_H - 172
    _field(c, 48, y, "Bill to", "Northbridge Freight Solutions LLC, Houston TX")
    _field(c, 330, y, "Load / BOL", f"{load['load']} / {load['bol']}")
    _field(c, 330, y - 24, "Delivered", pretty_date(load["stops"][-1]["appointment"]))

    y = PAGE_H - 224
    c.setFillColor(accent)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(48, y, "CHARGES AS INVOICED")
    y = _invoice_lines_table(c, invoice, y - 12)

    y -= 10
    c.setFillColor(INK)
    c.setFont("Helvetica", 8)
    c.drawString(PAGE_W - 260, y - 14, "Invoice total")
    c.setFont("Courier-Bold", 15)
    c.drawRightString(PAGE_W - 48, y - 15, money(invoice["total_cents"]))
    c.setFont("Helvetica", 6.8)
    c.setFillColor(GREY)
    c.drawString(PAGE_W - 260, y - 28, f"Net {load['rate_con']['payment_days']} · due {pretty_date(invoice['due'])}")

    y -= 60
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6.8)
    c.drawString(48, y, f"Carrier AP: {carrier['ap_contact']} · {carrier['ap_email']} · {carrier['phone']}")
    c.drawString(48, y - 11, "Enclosures: signed proof of delivery, facility in/out record where detained.")
    c.setFont("Helvetica-Oblique", 6.4)
    c.drawString(48, 44, f"Generated by {carrier['name']} billing · {invoice['number']}")


# --------------------------------------------------------------------------
# Proof of delivery
# --------------------------------------------------------------------------


def draw_pod(c: canvas.Canvas, load: dict, style: int) -> None:
    if style == 1:
        _pod_scan(c, load)
    elif style == 2:
        _pod_gate_ticket(c, load)
    else:
        _pod_form(c, load)


def _signature(c, x, y, seed: int) -> None:
    """A deterministic squiggle that reads as a signature at a glance."""
    rng = random.Random(seed)
    c.setStrokeColor(HexColor("#1b2a4a"))
    c.setLineWidth(1.05)
    c.setLineCap(1)
    path = c.beginPath()
    path.moveTo(x, y)
    cursor_x, cursor_y = x, y
    for i in range(9):
        dx = rng.uniform(7, 17)
        up = rng.uniform(6, 19) * (1 if i % 2 == 0 else -0.55)
        path.curveTo(
            cursor_x + dx * 0.3, cursor_y + up,
            cursor_x + dx * 0.7, cursor_y - up * 0.6,
            cursor_x + dx, cursor_y + rng.uniform(-3, 4),
        )
        cursor_x += dx
        cursor_y += rng.uniform(-2, 2)
    # trailing flick
    path.curveTo(cursor_x + 6, cursor_y + 12, cursor_x + 16, cursor_y + 10, cursor_x + 26, cursor_y + 2)
    c.drawPath(path, stroke=1, fill=0)
    c.setLineWidth(0.6)
    c.setStrokeColor(HexColor("#1b2a4a"))


def _stamp(c, x, y, label="RECEIVED", color="#b42318", angle=8, w=120) -> None:
    c.saveState()
    c.translate(x, y)
    c.rotate(angle)
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(1.6)
    c.rect(-w / 2, -14, w, 28, stroke=1, fill=0)
    c.setFillColor(HexColor(color))
    c.setFont("Helvetica-Bold", 10)
    c.drawCentredString(0, -4, label)
    c.restoreState()


def _pod_form(c, load: dict) -> None:
    carrier = load["carrier"]
    pod = load["pod"]
    c.setStrokeColor(LIGHT)
    c.setFillColor(HexColor("#ffffff"))
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(48, PAGE_H - 52, "PROOF OF DELIVERY / DELIVERY RECEIPT")
    c.setFont("Helvetica", 7.2)
    c.setFillColor(GREY)
    c.drawString(48, PAGE_H - 64, f"{carrier['name']} · carrier copy · BOL {load['bol']}")

    c.setStrokeColor(INK)
    c.setLineWidth(0.8)
    c.rect(48, PAGE_H - 176, PAGE_W - 96, 96, stroke=1, fill=0)
    c.setFillColor(INK)
    c.setFont("Helvetica", 7.4)
    rows = [
        ("Load", load["load"]),
        ("BOL / PRO", load["bol"]),
        ("Carrier", f"{carrier['name']} · MC {carrier['mc']}"),
        ("Driver", load["driver"]),
        ("Trailer / seal", load["trailer"]),
    ]
    x = 60
    y = PAGE_H - 100
    for i, (label, value) in enumerate(rows):
        _label(c, x, y - i * 15, label, size=6)
        c.setFont("Helvetica", 7.4)
        c.setFillColor(INK)
        c.drawString(x + 60, y - i * 15, value)

    y = PAGE_H - 206
    c.setFillColor(HexColor("#f2efe8"))
    c.rect(48, y, PAGE_W - 96, 16, stroke=0, fill=1)
    c.setFillColor(GREY)
    c.setFont("Helvetica-Bold", 6.4)
    c.drawString(54, y + 5, "STOP")
    c.drawString(84, y + 5, "FACILITY")
    c.drawString(300, y + 5, "APPOINTMENT")
    c.drawString(390, y + 5, "ARRIVAL")
    c.drawString(450, y + 5, "CHECK-IN")
    c.drawString(505, y + 5, "DEPARTURE")
    y -= 22

    for stop_index, stop in enumerate(pod["stops"]):
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8)
        c.drawString(54, y, str(stop_index + 1))
        c.setFont("Helvetica", 7.6)
        c.drawString(84, y, stop["facility"][:34])
        c.setFont("Helvetica", 7.2)
        c.setFillColor(GREY)
        c.drawString(300, y, f"{pretty_time(stop.get('appointment'))}")
        c.setFillColor(INK)
        c.setFont("Courier-Bold", 8.4)
        c.drawString(390, y, pretty_time(stop.get("arrival")) or "—")
        c.drawString(450, y, pretty_time(stop.get("check_in")) or "—")
        c.drawString(505, y, pretty_time(stop.get("departure")) or "—")
        c.setStrokeColor(HexColor("#e6e0d4"))
        c.setLineWidth(0.4)
        c.line(48, y - 8, PAGE_W - 48, y - 8)
        y -= 26

    y -= 6
    _label(c, 48, y, "Facility notes", size=6.2)
    y -= 11
    for note in pod["notes"]:
        c.setFillColor(HexColor("#1b2a4a"))
        c.setFont("Helvetica-Oblique", 7.2)
        c.drawString(54, y, f"• {note}")
        y -= 11

    # Signature block
    y = max(y - 24, 250)
    c.setStrokeColor(INK)
    c.setLineWidth(0.6)
    c.line(48, y, 250, y)
    _label(c, 48, y - 10, "Received by (signature)", size=6)
    c.setFillColor(INK)
    c.setFont("Helvetica", 8)
    c.drawString(48, y - 22, pod.get("signer_name") or "—")
    c.setFont("Helvetica", 7)
    c.setFillColor(GREY)
    c.drawString(48, y - 33, pod.get("signer_title") or "")

    c.setStrokeColor(INK)
    c.line(300, y, 520, y)
    _label(c, 300, y - 10, "Date / time received", size=6)
    c.setFont("Courier", 8)
    c.setFillColor(INK)
    c.drawString(300, y - 22, pretty_date(pod["delivered_on"]) + "  " + pretty_time(pod.get("received_at") or pod["stops"][-1].get("departure")))

    if pod.get("signed"):
        _signature(c, 70, y + 6, seed=hash(load["load"]) % 9999)
        _stamp(c, 460, y - 70, label=pod.get("stamp") or "RECEIVED", w=110)

    c.setFont("Helvetica", 6.4)
    c.setFillColor(HexColor("#9b948a"))
    c.drawString(48, 40, f"{load['load']} · POD · {carrier['name']} · page 1 of 1")


def _pod_scan(c, load) -> None:
    """A photographed paper POD: beige stock, slight rotation, typed and inked fields."""
    carrier = load["carrier"]
    pod = load["pod"]
    c.setFillColor(HexColor("#f3efe4"))
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    # paper edge
    c.setFillColor(HexColor("#fbf8f1"))
    c.saveState()
    c.translate(PAGE_W / 2, PAGE_H / 2)
    c.rotate(-1.1)
    c.rect(-PAGE_W / 2 + 26, -PAGE_H / 2 + 26, PAGE_W - 52, PAGE_H - 52, stroke=0, fill=1)
    c.restoreState()

    c.saveState()
    c.translate(PAGE_W / 2, PAGE_H / 2)
    c.rotate(-1.1)
    c.translate(-PAGE_W / 2, -PAGE_H / 2)

    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(52, PAGE_H - 62, "DELIVERY RECEIPT")
    c.setFont("Helvetica", 7)
    c.setFillColor(GREY)
    c.drawString(52, PAGE_H - 74, f"{carrier['name']}   MC {carrier['mc']}")
    c.drawRightString(PAGE_W - 52, PAGE_H - 62, pod["doc_number"])
    c.setLineWidth(0.7)
    c.line(52, PAGE_H - 82, PAGE_W - 52, PAGE_H - 82)

    y = PAGE_H - 106
    for label, value in [
        ("LOAD", load["load"]),
        ("BOL", load["bol"]),
        ("SHIPPER", load["stops"][0]["facility"]),
        ("CONSIGNEE", load["stops"][-1]["facility"]),
        ("DRIVER", load["driver"]),
        ("TRAILER", load["trailer"]),
    ]:
        c.setFillColor(GREY)
        c.setFont("Helvetica", 6.6)
        c.drawString(52, y, label)
        c.setFillColor(INK)
        c.setFont("Helvetica", 8)
        c.drawString(120, y, value)
        y -= 16

    y -= 8
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.4)
    c.drawString(52, y, "ARRIVAL / RELEASE TIMES")
    y -= 16
    c.setFont("Helvetica", 7)
    c.setFillColor(GREY)
    c.drawString(52, y, "This receipt is not valid without in and out times recorded by the facility.")
    y -= 24

    for stop in pod["stops"]:
        c.setFillColor(INK)
        c.setFont("Helvetica", 8)
        city = stop.get('city')
        label = f"{stop['facility']} — {city}, {stop['state']}" if city else stop['facility']
        c.drawString(52, y, label)
        y -= 20
        labels = [
            ("APPOINTMENT", stop.get("appointment")),
            ("ARRIVED", stop.get("arrival")),
            ("CHECKED IN", stop.get("check_in")),
            ("RELEASED", stop.get("departure")),
        ]
        x = 60
        for label, value in labels:
            c.setFillColor(GREY)
            c.setFont("Helvetica", 6)
            c.drawString(x, y, label)
            c.setStrokeColor(HexColor("#c9c2b2"))
            c.setLineWidth(0.5)
            c.line(x, y - 12, x + 96, y - 12)
            if value:
                c.setFillColor(HexColor("#1b2a4a"))
                c.setFont("Helvetica-Oblique", 10.5)
                c.drawString(x + 4, y - 10, pretty_time(value))
            x += 118
        y -= 34

    y -= 4
    c.setFillColor(HexColor("#1b2a4a"))
    c.setFont("Helvetica-Oblique", 8.2)
    for note in pod["notes"]:
        c.drawString(56, y, note)
        y -= 12

    y = max(y - 26, 220)
    c.setStrokeColor(HexColor("#7c7466"))
    c.setLineWidth(0.5)
    c.line(56, y, 300, y)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6)
    c.drawString(56, y - 10, "RECEIVER SIGNATURE")
    if pod.get("signed"):
        _signature(c, 72, y + 8, seed=hash(load["load"]) % 777)
        c.setFillColor(HexColor("#1b2a4a"))
        c.setFont("Helvetica-Oblique", 8)
        c.drawString(56, y - 22, pod.get("signer_name") or "")

    c.setStrokeColor(HexColor("#7c7466"))
    c.line(330, y, 540, y)
    c.setFillColor(GREY)
    c.setFont("Helvetica", 6)
    c.drawString(330, y - 10, "DATE / TIME")
    c.setFillColor(HexColor("#1b2a4a"))
    c.setFont("Helvetica-Oblique", 9)
    c.drawString(334, y - 22, f"{pretty_date(pod['delivered_on'])}  {pretty_time(pod['stops'][-1].get('departure')) or ''}")

    c.restoreState()

    if pod.get("stamp"):
        _stamp(c, 470, 250, label=pod["stamp"], color="#b42318", angle=-6, w=140)


def _pod_gate_ticket(c, load) -> None:
    carrier = load["carrier"]
    pod = load["pod"]
    c.setFillColor(HexColor("#ffffff"))
    c.setFillColor(INK)
    c.setFont("Courier-Bold", 10)
    c.drawString(56, PAGE_H - 54, "GATE / DOCK TIME RECORD")
    c.setFont("Courier", 7)
    c.setFillColor(GREY)
    c.drawString(56, PAGE_H - 66, f"{load['stops'][-1]['facility'].upper()} — RECEIVING OFFICE")
    c.setFont("Courier", 7)
    c.drawRightString(PAGE_W - 56, PAGE_H - 54, f"LOAD {load['load']}")
    c.drawRightString(PAGE_W - 56, PAGE_H - 66, f"CARRIER {carrier['mc']}")
    c.setLineWidth(1)
    c.line(56, PAGE_H - 76, PAGE_W - 56, PAGE_H - 76)
    c.setLineWidth(0.3)
    c.line(56, PAGE_H - 79, PAGE_W - 56, PAGE_H - 79)

    y = PAGE_H - 104
    fields = [
        ("BOL / PRO", load["bol"]),
        ("CARRIER", f"{carrier['name']} MC {carrier['mc']}"),
        ("DRIVER", load["driver"]),
        ("TRAILER / SEAL", load["trailer"]),
        ("DOOR ASSIGNED", load["pod"].get("dock") or "D-14"),
    ]
    c.setFont("Courier", 7.4)
    for label, value in fields:
        c.setFillColor(GREY)
        c.drawString(56, y, label)
        c.setFillColor(INK)
        c.drawString(180, y, value)
        y -= 14

    y -= 14
    c.setFillColor(HexColor("#0f1a14"))
    c.setFont("Courier-Bold", 7.4)
    c.drawString(56, y, "TIME STAMPS")
    y -= 18
    for label, key in [("APPOINTMENT", "appointment"), ("GATE IN / ARRIVAL", "arrival"), ("CHECK-IN", "check_in"), ("GATE OUT / RELEASED", "departure")]:
        value = pod["stops"][-1].get(key)
        c.setFillColor(GREY)
        c.setFont("Courier", 7)
        c.drawString(56, y, label)
        c.setStrokeColor(HexColor("#bdb6a6"))
        c.setLineWidth(0.4)
        c.line(180, y - 3, 320, y - 3)
        if value:
            c.setFillColor(INK)
            c.setFont("Courier-Bold", 9)
            c.drawString(184, y, f"{pretty_time(value)}  {pretty_date(value)}")
        y -= 22

    y -= 6
    c.setFillColor(GREY)
    c.setFont("Courier", 6.6)
    for note in pod["notes"]:
        c.drawString(56, y, f"> {note}")
        y -= 11

    y = max(y - 30, 200)
    c.setStrokeColor(INK)
    c.setLineWidth(0.5)
    c.line(56, y, 260, y)
    c.line(320, y, 520, y)
    c.setFillColor(GREY)
    c.setFont("Courier", 6)
    c.drawString(56, y - 10, "RECEIVING CLERK SIGNATURE")
    c.drawString(320, y - 10, "STAMP")
    if pod.get("signed"):
        _signature(c, 70, y + 8, seed=hash(load["load"]) % 521)
    _stamp(c, 430, y + 30, label=pod.get("stamp") or "RECEIVED", angle=-4, w=120, color="#0f1a14")

    c.setFont("Courier", 6)
    c.setFillColor(HexColor("#9b948a"))
    c.drawString(56, 40, f"Facility copy — {pod['doc_number']}")


def draw_prior_invoice(c: canvas.Canvas, load: dict) -> None:
    """The earlier submission that a duplicate re-bills."""
    prior = load["prior_invoice"]
    carrier = load["carrier"]
    accent = HexColor(carrier["accent"])
    c.setFillColor(HexColor("#f4f1ea"))
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(48, PAGE_H - 60, carrier["name"].upper())
    c.setFont("Helvetica", 7)
    c.setFillColor(GREY)
    c.drawString(48, PAGE_H - 72, f"MC {carrier['mc']} · USDOT {carrier['dot']}")
    c.setFillColor(accent)
    c.setFont("Helvetica-Bold", 10)
    c.drawRightString(PAGE_W - 48, PAGE_H - 60, "INVOICE — PAID")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 9)
    c.drawRightString(PAGE_W - 48, PAGE_H - 74, prior["number"])

    y = PAGE_H - 120
    c.setFillColor(INK)
    c.setFont("Helvetica", 8)
    for label, value in [
        ("Bill to", "Northbridge Freight Solutions LLC"),
        ("Load", load["load"]),
        ("BOL", load["bol"]),
        ("Invoice date", pretty_date(prior["date"])),
        ("Amount", money(prior["total_cents"])),
        ("Status", "Paid — Northbridge payment run 2026-11-13 (ACH)"),
    ]:
        c.setFillColor(GREY)
        c.drawString(48, y, label)
        c.setFillColor(INK)
        c.drawString(170, y, value)
        y -= 16

    y -= 20
    c.setStrokeColor(HexColor("#c9c2b2"))
    c.setLineWidth(0.6)
    c.line(48, y, PAGE_W - 48, y)
    y -= 20
    c.setFont("Helvetica", 8)
    c.setFillColor(GREY)
    c.drawString(48, y, "Linehaul, all-in (fuel included)")
    c.setFillColor(INK)
    c.drawRightString(PAGE_W - 48, y, money(prior["total_cents"]))
    y -= 16
    c.setFont("Helvetica-Bold", 10)
    c.drawString(PAGE_W - 200, y - 12, "TOTAL")
    c.drawRightString(PAGE_W - 48, y - 12, money(prior["total_cents"]))

    _stamp(c, 430, 170, label="PAID 11/13/26", color="#0f766e", angle=-7, w=160)
    c.setFont("Helvetica", 6.4)
    c.setFillColor(HexColor("#9b948a"))
    c.drawString(48, 40, f"Reprint of {prior['number']} · paid record")
