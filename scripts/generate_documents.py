#!/usr/bin/env python3
"""Generate the MarginGuard sample corpus.

Ten loads for one fictional brokerage, each with a rate confirmation, a carrier
invoice, a proof of delivery and a hand-verified ground-truth file. Every load
is built to exercise a different rule in the match engine, and every dollar in
`evals/expected/` is written out by hand rather than derived from the engine, so
the eval is a genuine cross-check rather than a mirror.

Run: python3 scripts/generate_documents.py
"""

from __future__ import annotations

import json
import os
import sys

from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from pdf_layouts import (  # noqa: E402
    draw_invoice,
    draw_pod,
    draw_prior_invoice,
    draw_rate_con,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS_DIR = os.path.join(ROOT, "public", "documents")
DATA_DIR = os.path.join(ROOT, "src", "data")
EXPECTED_DIR = os.path.join(ROOT, "evals", "expected")

BROKER = {
    "name": "Northbridge Freight Solutions LLC",
    "mc": "1184402",
    "dot": "3091884",
    "address": "4400 Post Oak Pkwy, Suite 1200, Houston, TX 77027",
    "phone": "(713) 555-0148",
    "email": "ap@northbridgefreight.com",
    "contact_name": "Renata Okafor",
    "contact_title": "Accounts Payable Lead",
}

BASE_TERMS = (
    "No accessorial charge — detention, layover, lumper, liftgate, TONU or extra stop — is payable "
    "unless it is stated on this rate confirmation or approved in writing by Northbridge Freight "
    "Solutions before the charge is incurred. Detention requires facility in/out times. Lumper fees "
    "require an itemised receipt. Any charge not stated here will be deducted from the carrier's invoice."
)


def detention_clause(rate: int, cap: int, clock: str = "laterOfAppointmentAndCheckIn", free: int = 2) -> str:
    if clock == "arrival":
        start = f"two ({free}) hours after the driver records arrival"
    elif clock == "checkIn":
        start = f"two ({free}) hours after the driver checks in at the facility"
    else:
        start = (
            f"two ({free}) hours after the later of the scheduled appointment time and the driver's "
            "check-in at the facility"
        )
    return (
        f"Detention: free time begins {start}. Thereafter ${rate / 100:,.2f} per hour, "
        f"maximum ${cap / 100:,.2f} per load. Facility in/out times are required, and the carrier "
        "must notify Northbridge before free time expires."
    )


def stop(seq, kind, facility, address, city, state, zip_code, appointment, reference):
    return {
        "sequence": seq,
        "type": kind,
        "facility": facility,
        "address": address,
        "city": city,
        "state": state,
        "zip": zip_code,
        "appointment": appointment,
        "reference": reference,
    }


def pod_stop(kind, facility, appointment=None, arrival=None, check_in=None, departure=None, notes=None):
    return {
        "type": kind,
        "facility": facility,
        "appointment": appointment,
        "arrival": arrival,
        "check_in": check_in,
        "departure": departure,
        "notes": notes or [],
    }


def line(description, quantity, unit, rate_cents, amount_cents, note=None):
    return {
        "description": description,
        "quantity": quantity,
        "unit": unit,
        "rate_cents": rate_cents,
        "amount_cents": amount_cents,
        "note": note,
    }


def build_loads() -> list[dict]:
    loads: list[dict] = []

    def add(**kwargs):
        loads.append(kwargs)

    # 1 — clean ------------------------------------------------------------
    add(
        load="MG-4471",
        bol="NB-4471-A",
        driver="M. Delgado",
        trailer="NBX-4412 / seal 992014",
        carrier=dict(name="Cedar Ridge Transport LLC", mc="902145", dot="2398714", city="Cedar Rapids, IA",
                     dispatcher="A. Boyd · (319) 555-0177", accent="#1f4e79",
                     ap_contact="Billing — K. Stroud", ap_email="ar@cedarridgetransport.com", phone="(319) 555-0100",
                     signer="A. Boyd"),
        equipment="53' dry van",
        commodity="Packaged dry food, palletized",
        weight=38400,
        pallets=24,
        temp=None,
        stops=[
            stop(1, "pickup", "Halenholm Foods, Dock 4", "120 Industrial Ave", "Elizabeth", "NJ", "07201",
                 "2026-09-14T09:00:00", "PU 55712 / PO 44819"),
            stop(2, "delivery", "Raloworth Grocers DC", "9800 Commerce Pkwy", "Dallas", "TX", "75247",
                 "2026-09-15T09:00:00", "APPT DAL-20419"),
        ],
        rate_con=dict(
            issued="2026-09-12", revision=1, linehaul_cents=245000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=15000,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="CR-100842", date="2026-09-21", due="2026-10-21", remit_to=None,
                     lines=[line("Linehaul — Elizabeth NJ to Dallas TX (all-in)", 1, "flat", 245000, 245000)]),
        pod=dict(doc_number="POD-4471", signed=True, signer_name="L. Mayfield", signer_title="Receiving lead",
                 delivered_on="2026-09-15", received_at="2026-09-15T10:31:00", stamp="RECEIVED",
                 stops=[pod_stop("pickup", "Halenholm Foods", "2026-09-14T09:00:00", "2026-09-14T08:31:00",
                                 "2026-09-14T08:44:00", "2026-09-14T10:20:00"),
                        pod_stop("delivery", "Raloworth Grocers DC", "2026-09-15T09:00:00", "2026-09-15T08:52:00",
                                 "2026-09-15T09:12:00", "2026-09-15T10:31:00")],
                 notes=["Live unload at dock 14. Clean, no exceptions.", "Pallets exchanged 24 in / 24 out."]),
        prior_invoice=None,
    )

    # 2 — detention: rate, hours and cap all wrong --------------------------
    add(
        load="MG-4472",
        bol="NB-4472-A",
        driver="T. Whitlock",
        trailer="BWH-8830 / seal 448120",
        carrier=dict(name="Blackwater Haulage Inc", mc="881210", dot="3380112", city="Shreveport, LA",
                     dispatcher="R. Cormier · (318) 555-0155", accent="#4a1d1d",
                     ap_contact="Billing — D. Prejean", ap_email="billing@blackwaterhaulage.com", phone="(318) 555-0111",
                     signer="R. Cormier"),
        equipment="53' reefer",
        commodity="Fresh produce, palletized",
        weight=44000,
        pallets=26,
        temp="34°F continuous",
        stops=[
            stop(1, "pickup", "Rio Verde Produce Cold Storage", "1400 Mines Rd", "Laredo", "TX", "78045",
                 "2026-10-06T14:00:00", "PU 8841 / PO 55210"),
            stop(2, "delivery", "Bluff City Distribution Center", "4620 Lamar Ave", "Memphis", "TN", "38118",
                 "2026-10-08T06:00:00", "APPT MEM-77120"),
        ],
        rate_con=dict(
            issued="2026-10-03", revision=1, linehaul_cents=318000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="BH-20914", date="2026-10-14", due="2026-11-13", remit_to=None,
                     lines=[
                         line("Linehaul — Laredo TX to Memphis TN (all-in)", 1, "flat", 318000, 318000),
                         line("Detention — Bluff City DC", 4.5, "hour", 7500, 33750,
                              note="Driver on site 05:41 to 11:22 per GPS"),
                     ]),
        pod=dict(doc_number="POD-4472", signed=True, signer_name="J. Ardoin", signer_title="Receiving supervisor",
                 delivered_on="2026-10-08", received_at="2026-10-08T11:22:00", stamp="RECEIVED", dock="D-6",
                 stops=[pod_stop("pickup", "Rio Verde Produce", "2026-10-06T14:00:00", "2026-10-06T13:38:00",
                                 "2026-10-06T13:52:00", "2026-10-06T16:05:00"),
                        pod_stop("delivery", "Bluff City Distribution Center", "2026-10-08T06:00:00",
                                 "2026-10-08T05:41:00", "2026-10-08T05:58:00", "2026-10-08T11:22:00",
                                 ["Driver notified broker of delay at 07:41 by email.", "Trailer temperature 33.8°F at release."])],
                 notes=["Driver notified broker of delay at 07:41 by email.", "4 pallets re-stacked by consignee."]),
        prior_invoice=None,
    )

    # 3 — liftgate nobody ordered -----------------------------------------
    add(
        load="MG-4473",
        bol="NB-4473-A",
        driver="S. Okafor",
        trailer="SLC-2210 / seal 771903",
        carrier=dict(name="Summit Line Carriers", mc="1044771", dot="2810330", city="Columbus, OH",
                     dispatcher="M. Halloran · (614) 555-0190", accent="#14532d",
                     ap_contact="Billing — T. Nguyen", ap_email="invoices@summitlinecarriers.com", phone="(614) 555-0122",
                     signer="M. Halloran"),
        equipment="53' dry van",
        commodity="Retail fixtures, palletized",
        weight=22150,
        pallets=18,
        temp=None,
        stops=[
            stop(1, "pickup", "Groveport Fulfillment Center", "6800 Commerce Ct", "Columbus", "OH", "43125",
                 "2026-10-13T08:30:00", "PU 2210 / PO 90014"),
            stop(2, "delivery", "Ridgeline Distribution", "1150 Kansas Ave", "Kansas City", "MO", "64105",
                 "2026-10-15T10:00:00", "APPT KC-33810"),
        ],
        rate_con=dict(
            issued="2026-10-10", revision=1, linehaul_cents=189000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="SC-77420", date="2026-10-21", due="2026-11-20", remit_to=None,
                     lines=[
                         line("Linehaul — Columbus OH to Kansas City MO (all-in)", 1, "flat", 189000, 189000),
                         line("Liftgate — delivery", 1, "flat", 18500, 18500),
                     ]),
        pod=dict(doc_number="POD-4473", signed=True, signer_name="B. Keller", signer_title="Dock manager",
                 delivered_on="2026-10-15", received_at="2026-10-15T12:20:00", stamp="DELIVERED", dock="Dock 3",
                 stops=[pod_stop("pickup", "Groveport Fulfillment", "2026-10-13T08:30:00", "2026-10-13T08:12:00",
                                 "2026-10-13T08:30:00", "2026-10-13T10:02:00"),
                        pod_stop("delivery", "Ridgeline Distribution", "2026-10-15T10:00:00", "2026-10-15T09:47:00",
                                 "2026-10-15T10:05:00", "2026-10-15T12:20:00",
                                 ["Dock-level delivery, forklift unload.", "No liftgate required."])],
                 notes=["Dock-level delivery, forklift unload.", "No liftgate required."]),
        prior_invoice=None,
    )

    # 4 — lumper with no receipt -------------------------------------------
    add(
        load="MG-4474",
        bol="NB-4474-A",
        driver="C. Vega",
        trailer="DPT-5541 / seal 220188",
        carrier=dict(name="Delta Point Trucking LLC", mc="755903", dot="1994118", city="Savannah, GA",
                     dispatcher="L. Pruitt · (912) 555-0166", accent="#3b2f63",
                     ap_contact="Billing — A. Osei", ap_email="billing@deltapointtrucking.com", phone="(912) 555-0133",
                     signer="L. Pruitt"),
        equipment="53' dry van",
        commodity="Medical supplies, palletized",
        weight=18400,
        pallets=16,
        temp=None,
        stops=[
            stop(1, "pickup", "Savannah Port Logistics", "2 Bryan Woods Rd", "Savannah", "GA", "31415",
                 "2026-10-19T07:00:00", "PU 9932 / PO 77012"),
            stop(2, "delivery", "Carolina Medical Supply DC", "7300 Reames Rd", "Charlotte", "NC", "28216",
                 "2026-10-20T13:00:00", "APPT CLT-55104"),
        ],
        rate_con=dict(
            issued="2026-10-17", revision=1, linehaul_cents=154000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=15000,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="DP-33871", date="2026-10-27", due="2026-11-26", remit_to=None,
                     lines=[
                         line("Linehaul — Savannah GA to Charlotte NC (all-in)", 1, "flat", 154000, 154000),
                         line("Lumper — consignee unload fee paid by driver", 1, "flat", 17500, 17500,
                              note="Receipt to follow"),
                     ]),
        pod=dict(doc_number="POD-4474", signed=True, signer_name="R. Aldridge", signer_title="Receiving",
                 delivered_on="2026-10-20", received_at="2026-10-20T15:52:00", stamp="RECEIVED", dock="D-11",
                 stops=[pod_stop("pickup", "Savannah Port Logistics", "2026-10-19T07:00:00", "2026-10-19T06:47:00",
                                 "2026-10-19T07:02:00", "2026-10-19T08:40:00"),
                        pod_stop("delivery", "Carolina Medical Supply DC", "2026-10-20T13:00:00", "2026-10-20T12:38:00",
                                 "2026-10-20T13:10:00", "2026-10-20T15:52:00",
                                 ["Consignee unload crew used; driver paid lumper.", "Receipt retained by driver."])],
                 notes=["Consignee unload crew used; driver paid lumper.", "Receipt retained by driver."],
                 lumper_receipt=False),
        prior_invoice=None,
    )

    # 5 — duplicate submission ---------------------------------------------
    add(
        load="MG-4475",
        bol="NB-4475-A",
        driver="P. Nakamura",
        trailer="RHF-1180 / seal 550277",
        carrier=dict(name="Redhawk Freightways", mc="1128904", dot="3177450", city="Fresno, CA",
                     dispatcher="E. Salas · (559) 555-0144", accent="#7c2d12",
                     ap_contact="Billing — J. Ruiz", ap_email="ar@redhawkfreightways.com", phone="(559) 555-0119",
                     signer="E. Salas"),
        equipment="53' dry van",
        commodity="Bottled beverages, palletized",
        weight=44200,
        pallets=28,
        temp=None,
        stops=[
            stop(1, "pickup", "Central Valley Packing Co", "3100 S Cherry Ave", "Fresno", "CA", "93706",
                 "2026-11-03T06:30:00", "PU 4410 / PO 61008"),
            stop(2, "delivery", "Sonora Retail DC", "4700 W Buckeye Rd", "Phoenix", "AZ", "85043",
                 "2026-11-05T11:00:00", "APPT PHX-88120"),
        ],
        rate_con=dict(
            issued="2026-10-31", revision=1, linehaul_cents=242000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="RH-5592", date="2026-11-21", due="2026-12-21", remit_to="Redhawk Freightways (factored)",
                     lines=[line("Linehaul — Fresno CA to Phoenix AZ (all-in)", 1, "flat", 242000, 242000)]),
        pod=dict(doc_number="POD-4475", signed=True, signer_name="V. Chacon", signer_title="Receiving lead",
                 delivered_on="2026-11-05", received_at="2026-11-05T13:15:00", stamp="RECEIVED", dock="D-22",
                 stops=[pod_stop("pickup", "Central Valley Packing", "2026-11-03T06:30:00", "2026-11-03T06:11:00",
                                 "2026-11-03T06:30:00", "2026-11-03T08:05:00"),
                        pod_stop("delivery", "Sonora Retail DC", "2026-11-05T11:00:00", "2026-11-05T10:44:00",
                                 "2026-11-05T11:02:00", "2026-11-05T13:15:00")],
                 notes=["Live unload, 28 pallets received.", "Seal intact at delivery."]),
        prior_invoice=dict(number="RH-5471", date="2026-11-06", total_cents=242000),
    )

    # 6 — POD with no release time -----------------------------------------
    add(
        load="MG-4476",
        bol="NB-4476-A",
        driver="D. Mbeki",
        trailer="PHC-3320 / seal 104882",
        carrier=dict(name="Pinehurst Carriers Inc", mc="967221", dot="2605583", city="Allentown, PA",
                     dispatcher="K. Dorne · (610) 555-0171", accent="#0f4c5c",
                     ap_contact="Billing — S. Kaur", ap_email="billing@pinehurstcarriers.com", phone="(610) 555-0140",
                     signer="K. Dorne"),
        equipment="53' dry van",
        commodity="Paper products, palletized",
        weight=36900,
        pallets=22,
        temp=None,
        stops=[
            stop(1, "pickup", "Lehigh Valley Foods", "6400 Tilghman St", "Allentown", "PA", "18106",
                 "2026-11-09T09:30:00", "PU 6612 / PO 33019"),
            stop(2, "delivery", "James River Grocers", "2901 Deepwater Terminal Rd", "Richmond", "VA", "23234",
                 "2026-11-10T10:30:00", "APPT RIC-44081"),
        ],
        rate_con=dict(
            issued="2026-11-07", revision=1, linehaul_cents=167500, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=6500, cap=20000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(6500, 20000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="PH-61208", date="2026-11-17", due="2026-12-17", remit_to=None,
                     lines=[
                         line("Linehaul — Allentown PA to Richmond VA (all-in)", 1, "flat", 167500, 167500),
                         line("Detention — James River Grocers", 3.0, "hour", 7500, 22500,
                              note="Detention form requested from facility"),
                     ]),
        pod=dict(doc_number="POD-4476", signed=True, signer_name="H. Bissette", signer_title="Shipping clerk",
                 delivered_on="2026-11-10", received_at="2026-11-10T13:40:00", stamp="RECEIVED", dock="D-8",
                 stops=[pod_stop("pickup", "Lehigh Valley Foods", "2026-11-09T09:30:00", "2026-11-09T09:14:00",
                                 "2026-11-09T09:31:00", "2026-11-09T11:12:00"),
                        pod_stop("delivery", "James River Grocers", "2026-11-10T10:30:00", "2026-11-10T10:14:00",
                                 "2026-11-10T10:20:00", None,
                                 ["Receiver signed at 13:40; release time not recorded.", "Driver waited in door 8."])],
                 notes=["Receiver signed at 13:40; release time not recorded.", "Driver waited in door 8."],
                 detention_form=False),
        prior_invoice=None,
    )

    # 7 — TONU on a load that ran ------------------------------------------
    add(
        load="MG-4477",
        bol="NB-4477-A",
        driver="R. Ibarra",
        trailer="GLC-7701 / seal 660341",
        carrier=dict(name="Gulfstream Logistics Co", mc="1188003", dot="3302419", city="Mobile, AL",
                     dispatcher="N. Boudreaux · (251) 555-0188", accent="#1e3a5f",
                     ap_contact="Billing — C. Thibodeaux", ap_email="billing@gulfstreamlogistics.co", phone="(251) 555-0157",
                     signer="N. Boudreaux"),
        equipment="53' flatbed",
        commodity="Coiled steel, tarped",
        weight=47500,
        pallets=0,
        temp=None,
        stops=[
            stop(1, "pickup", "Port City Steel Supply", "1801 Telegraph Rd", "Mobile", "AL", "36610",
                 "2026-11-12T08:00:00", "PU 7710 / PO 22004"),
            stop(2, "delivery", "Bayou Chemical Depot", "5700 Scenic Hwy", "Baton Rouge", "LA", "70805",
                 "2026-11-13T15:00:00", "APPT BTR-99017"),
        ],
        rate_con=dict(
            issued="2026-11-10", revision=1, linehaul_cents=172000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="GL-90233", date="2026-11-19", due="2026-12-19", remit_to=None,
                     lines=[
                         line("Linehaul — Mobile AL to Baton Rouge LA (all-in)", 1, "flat", 172000, 172000),
                         line("Truck ordered not used — cancelled after dispatch", 1, "flat", 20000, 20000),
                     ]),
        pod=dict(doc_number="POD-4477", signed=True, signer_name="T. Rowe", signer_title="Yard supervisor",
                 delivered_on="2026-11-13", received_at="2026-11-13T16:40:00", stamp="DELIVERED", dock="Yard 4",
                 stops=[pod_stop("pickup", "Port City Steel Supply", "2026-11-12T08:00:00", "2026-11-12T07:46:00",
                                 "2026-11-12T08:03:00", "2026-11-12T09:35:00"),
                        pod_stop("delivery", "Bayou Chemical Depot", "2026-11-13T15:00:00", "2026-11-13T14:36:00",
                                 "2026-11-13T14:55:00", "2026-11-13T16:40:00",
                                 ["Steel coils delivered and signed for.", "Tarps removed at delivery."])],
                 notes=["Steel coils delivered and signed for.", "Tarps removed at delivery."]),
        prior_invoice=None,
    )

    # 8 — the clock argument ------------------------------------------------
    add(
        load="MG-4478",
        bol="NB-4478-A",
        driver="A. Ferrer",
        trailer="IRN-6620 / seal 338901",
        carrier=dict(name="Ironline Transport", mc="883412", dot="2245590", city="Laredo, TX",
                     dispatcher="G. Villarreal · (956) 555-0163", accent="#3f3f46",
                     ap_contact="Billing — M. Solis", ap_email="ar@ironlinetransport.com", phone="(956) 555-0128",
                     signer="G. Villarreal"),
        equipment="53' dry van",
        commodity="Auto parts, crated",
        weight=31200,
        pallets=20,
        temp=None,
        stops=[
            stop(1, "pickup", "Laredo Bonded Warehouse", "12002 Sara Rd", "Laredo", "TX", "78045",
                 "2026-11-17T16:00:00", "PU 3390 / PO 11022"),
            stop(2, "delivery", "Alamo Industrial Supply", "8610 Mission Rd", "San Antonio", "TX", "78214",
                 "2026-11-18T09:00:00", "APPT SAT-22015"),
        ],
        rate_con=dict(
            issued="2026-11-15", revision=2, linehaul_cents=115000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=6500, cap=25000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(6500, 25000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="IT-44109", date="2026-11-24", due="2026-12-24", remit_to=None,
                     lines=[
                         line("Linehaul — Laredo TX to San Antonio TX (all-in)", 1, "flat", 115000, 115000),
                         line("Detention — 08:13 arrival to 12:40 release", 4.45, "hour", 7500, 33375,
                              note="Billed from driver arrival per carrier tariff"),
                     ]),
        pod=dict(doc_number="POD-4478", signed=True, signer_name="E. Campos", signer_title="Receiving clerk",
                 delivered_on="2026-11-18", received_at="2026-11-18T12:40:00", stamp="RECEIVED", dock="D-2",
                 stops=[pod_stop("pickup", "Laredo Bonded Warehouse", "2026-11-17T16:00:00", "2026-11-17T15:41:00",
                                 "2026-11-17T16:04:00", "2026-11-17T17:26:00"),
                        pod_stop("delivery", "Alamo Industrial Supply", "2026-11-18T09:00:00", "2026-11-18T08:13:00",
                                 "2026-11-18T09:07:00", "2026-11-18T12:40:00",
                                 ["Driver called dispatch at 12:05 about the delay.", "Appointment honoured at 09:00."])],
                 notes=["Driver called dispatch at 12:05 about the delay.", "Appointment honoured at 09:00."]),
        prior_invoice=None,
    )

    # 9 — fuel on an all-in rate -------------------------------------------
    add(
        load="MG-4479",
        bol="NB-4479-A",
        driver="L. Nunez",
        trailer="CBF-2290 / seal 880412",
        carrier=dict(name="Coastal Bend Freight", mc="1012288", dot="2956711", city="Corpus Christi, TX",
                     dispatcher="I. Garza · (361) 555-0195", accent="#0e7490",
                     ap_contact="Billing — F. Delacruz", ap_email="billing@coastalbendfreight.com", phone="(361) 555-0170",
                     signer="I. Garza"),
        equipment="48' flatbed",
        commodity="Steel pipe, banded",
        weight=41800,
        pallets=0,
        temp=None,
        stops=[
            stop(1, "pickup", "Harbor Metals", "4400 Up River Rd", "Corpus Christi", "TX", "78408",
                 "2026-11-20T07:30:00", "PU 1180 / PO 44601"),
            stop(2, "delivery", "Ship Channel Plastics", "9020 Clinton Dr", "Houston", "TX", "77029",
                 "2026-11-20T16:30:00", "APPT HOU-70118"),
        ],
        rate_con=dict(
            issued="2026-11-18", revision=1, linehaul_cents=98000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=dict(free=2, rate=5000, cap=15000, clock="laterOfAppointmentAndCheckIn",
                               clause=detention_clause(5000, 15000)),
                layover_cents=25000, tonu_cents=20000, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="CB-22017", date="2026-11-25", due="2026-12-25", remit_to=None,
                     lines=[
                         line("Linehaul — Corpus Christi TX to Houston TX", 1, "flat", 98000, 98000),
                         line("Fuel surcharge — DOE index week 47", 188, "mile", 166, 31200),
                     ]),
        pod=dict(doc_number="POD-4479", signed=True, signer_name="K. Bui", signer_title="Warehouse manager",
                 delivered_on="2026-11-20", received_at="2026-11-20T18:05:00", stamp="RECEIVED", dock="Bay 2",
                 stops=[pod_stop("pickup", "Harbor Metals", "2026-11-20T07:30:00", "2026-11-20T07:12:00",
                                 "2026-11-20T07:30:00", "2026-11-20T08:55:00"),
                        pod_stop("delivery", "Ship Channel Plastics", "2026-11-20T16:30:00", "2026-11-20T16:12:00",
                                 "2026-11-20T16:30:00", "2026-11-20T18:05:00",
                                 ["Pipe offloaded by consignee crane.", "No exceptions noted."])],
                 notes=["Pipe offloaded by consignee crane.", "No exceptions noted."]),
        prior_invoice=None,
    )

    # 10 — rate con silent on detention ------------------------------------
    add(
        load="MG-4480",
        bol="NB-4480-A",
        driver="H. Yildiz",
        trailer="LPH-8844 / seal 991023",
        carrier=dict(name="Lantern Peak Hauling", mc="1099113", dot="3120984", city="Denver, CO",
                     dispatcher="B. Sorenson · (303) 555-0182", accent="#78350f",
                     ap_contact="Billing — P. Lindqvist", ap_email="ar@lanternpeakhauling.com", phone="(303) 555-0164",
                     signer="B. Sorenson"),
        equipment="53' reefer",
        commodity="Beverage concentrate, palletized",
        weight=41200,
        pallets=24,
        temp="38°F",
        stops=[
            stop(1, "pickup", "Front Range Beverage", "11800 E 33rd Ave", "Denver", "CO", "80238",
                 "2026-12-01T05:00:00", "PU 5501 / PO 88210"),
            stop(2, "delivery", "Wasatch Grocery DC", "4500 W 2100 S", "Salt Lake City", "UT", "84104",
                 "2026-12-03T07:30:00", "APPT SLC-31009"),
        ],
        rate_con=dict(
            issued="2026-11-28", revision=1, linehaul_cents=209000, fuel_included=True, payment_days=30,
            terms=dict(
                detention=None,
                layover_cents=None, tonu_cents=None, lumper_cap_cents=None,
                extra_stop_cents=None, liftgate_authorised=False,
            ),
        ),
        invoice=dict(number="LP-7712", date="2026-12-07", due="2027-01-06", remit_to=None,
                     lines=[
                         line("Linehaul — Denver CO to Salt Lake City UT (all-in)", 1, "flat", 209000, 209000),
                         line("Detention — Wasatch Grocery DC", 4.0, "hour", 6000, 24000,
                              note="Facility time sheet attached"),
                     ]),
        pod=dict(doc_number="POD-4480", signed=True, signer_name="S. Archuleta", signer_title="Receiving lead",
                 delivered_on="2026-12-03", received_at="2026-12-03T11:34:00", stamp="RECEIVED", dock="D-17",
                 stops=[pod_stop("pickup", "Front Range Beverage", "2026-12-01T05:00:00", "2026-12-01T04:48:00",
                                 "2026-12-01T05:02:00", "2026-12-01T06:50:00"),
                        pod_stop("delivery", "Wasatch Grocery DC", "2026-12-03T07:30:00", "2026-12-03T07:20:00",
                                 "2026-12-03T07:33:00", "2026-12-03T11:34:00",
                                 ["Facility time sheet signed by receiving lead.", "Trailer temp 37.6°F at release."])],
                 notes=["Facility time sheet signed by receiving lead.", "Trailer temp 37.6°F at release."],
                 detention_form=True),
        prior_invoice=None,
    )

    factors = [
        "Redstone Capital Factors, Dallas TX",
        "Piney Woods Receivables, Tyler TX",
        "Gulf Factors LLC, New Orleans LA",
        "Front Range Capital, Denver CO",
    ]
    for position, load in enumerate(loads):
        load["broker"] = BROKER
        load["terms_paragraph"] = BASE_TERMS
        load["carrier"]["factor"] = factors[position % len(factors)]
        load["invoice"]["total_cents"] = sum(item["amount_cents"] for item in load["invoice"]["lines"])

    return loads


# --------------------------------------------------------------------------
# Serialisation
# --------------------------------------------------------------------------


def iso(load: dict, key: str) -> str | None:
    return load["pod"]["stops"][-1].get(key)


def rate_con_json(load: dict) -> dict:
    rc = load["rate_con"]
    terms = rc["terms"]
    detention = terms["detention"]
    return {
        "loadNumber": load["load"],
        "revision": rc["revision"],
        "issuedOn": rc["issued"],
        "broker": {
            "name": BROKER["name"],
            "mcNumber": BROKER["mc"],
            "dotNumber": BROKER["dot"],
            "address": BROKER["address"],
            "contactName": BROKER["contact_name"],
            "email": BROKER["email"],
            "phone": BROKER["phone"],
        },
        "carrier": {
            "name": load["carrier"]["name"],
            "mcNumber": load["carrier"]["mc"],
            "dotNumber": load["carrier"]["dot"],
            "address": load["carrier"]["city"],
            "contactName": load["carrier"]["dispatcher"],
            "email": load["carrier"]["ap_email"],
            "phone": load["carrier"]["phone"],
        },
        "stops": [
            {
                "sequence": s["sequence"],
                "type": s["type"],
                "facility": s["facility"],
                "city": s["city"],
                "state": s["state"],
                "appointment": s["appointment"],
                "reference": s["reference"],
            }
            for s in load["stops"]
        ],
        "linehaulCents": rc["linehaul_cents"],
        "fuelIncluded": rc["fuel_included"],
        "fuelCents": None if rc["fuel_included"] else 0,
        "totalToCarrierCents": rc["linehaul_cents"],
        "accessorials": {
            "detention": None
            if detention is None
            else {
                "freeHours": detention["free"],
                "hourlyRateCents": detention["rate"],
                "maxChargeCents": detention["cap"],
                "clock": detention["clock"],
                "noticeRequiredBeforeFreeTimeExpires": True,
                "requiresFacilitySignature": True,
                "clauseText": detention["clause"],
            },
            "tonuCents": terms["tonu_cents"],
            "layoverCentsPerDay": terms["layover_cents"],
            "lumperCapCents": terms["lumper_cap_cents"],
            "lumperRequiresReceipt": True,
            "liftgateAuthorized": terms["liftgate_authorised"],
            "extraStopCents": terms["extra_stop_cents"],
            "requiresPreApproval": True,
            "clauseText": load["terms_paragraph"],
        },
        "paymentTermsDays": rc["payment_days"],
        "documentPath": f"/documents/{load['load']}/rate-confirmation.pdf",
    }


KIND_BY_PREFIX = {
    "Linehaul": "linehaul",
    "Fuel": "fuel",
    "Detention": "detention",
    "Lumper": "lumper",
    "Liftgate": "liftgate",
    "Truck ordered not used": "tonu",
    "TONU": "tonu",
}


def kind_of(description: str) -> str:
    for prefix, kind in KIND_BY_PREFIX.items():
        if description.startswith(prefix):
            return kind
    return "unknown"


def invoice_json(load: dict) -> dict:
    invoice = load["invoice"]
    return {
        "invoiceNumber": invoice["number"],
        "loadNumber": load["load"],
        "carrierName": load["carrier"]["name"],
        "invoiceDate": invoice["date"],
        "remitTo": invoice.get("remit_to") or load["carrier"]["name"],
        "lines": [
            {
                "lineNo": index + 1,
                "kind": kind_of(item["description"]),
                "rawDescription": item["description"],
                "quantity": item["quantity"],
                "unit": item["unit"],
                "rateCents": item["rate_cents"],
                "amountCents": item["amount_cents"],
            }
            for index, item in enumerate(invoice["lines"])
        ],
        "totalCents": sum(item["amount_cents"] for item in invoice["lines"]),
        "documentPath": f"/documents/{load['load']}/carrier-invoice.pdf",
    }


def pod_json(load: dict) -> dict:
    pod = load["pod"]
    delivery = pod["stops"][-1]
    return {
        "loadNumber": load["load"],
        "signed": pod["signed"],
        "signerName": pod.get("signer_name"),
        "deliveredOn": pod["delivered_on"],
        "stops": [
            {
                "type": s["type"],
                "facility": s["facility"],
                "appointment": s.get("appointment"),
                "arrival": s.get("arrival"),
                "checkIn": s.get("check_in"),
                "departure": s.get("departure"),
                "signedBy": pod.get("signer_name") if s["type"] == "delivery" else None,
                "signaturePresent": pod["signed"],
                "notes": s.get("notes") or [],
            }
            for s in pod["stops"]
        ],
        "lumperReceiptAttached": pod.get("lumper_receipt", False),
        "detentionFormAttached": pod.get("detention_form", False),
        "documentPath": f"/documents/{load['load']}/proof-of-delivery.pdf",
    }


def prior_invoices_json(load: dict) -> list[dict]:
    prior = load.get("prior_invoice")
    if not prior:
        return []
    return [
        {
            "invoiceNumber": prior["number"],
            "loadNumber": load["load"],
            "carrierName": load["carrier"]["name"],
            "invoiceDate": prior["date"],
            "lines": [],
            "totalCents": prior["total_cents"],
            "documentPath": f"/documents/{load['load']}/prior-invoice.pdf",
        }
    ]


# --------------------------------------------------------------------------
# Render
# --------------------------------------------------------------------------


def render(load: dict, index: int) -> None:
    folder = os.path.join(DOCS_DIR, load["load"])
    os.makedirs(folder, exist_ok=True)

    rc_path = os.path.join(folder, "rate-confirmation.pdf")
    c = canvas.Canvas(rc_path, pagesize=letter)
    draw_rate_con(c, load, style=index % 3)
    c.showPage()
    c.save()

    inv_path = os.path.join(folder, "carrier-invoice.pdf")
    c = canvas.Canvas(inv_path, pagesize=letter)
    draw_invoice(c, load, style=(index + 2) % 3)
    c.showPage()
    c.save()

    pod_path = os.path.join(folder, "proof-of-delivery.pdf")
    c = canvas.Canvas(pod_path, pagesize=letter)
    draw_pod(c, load, style=(index + 1) % 3)
    c.showPage()
    c.save()

    if load.get("prior_invoice"):
        prior_path = os.path.join(folder, "prior-invoice.pdf")
        c = canvas.Canvas(prior_path, pagesize=letter)
        draw_prior_invoice(c, load)
        c.showPage()
        c.save()


def write_json(path: str, payload) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")


def main() -> None:
    loads = build_loads()
    os.makedirs(DOCS_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)

    corpus = []
    for index, load in enumerate(loads):
        render(load, index)
        corpus.append(
            {
                "loadNumber": load["load"],
                "rateCon": rate_con_json(load),
                "invoice": invoice_json(load),
                "pod": pod_json(load),
                "priorInvoices": prior_invoices_json(load),
            }
        )

    write_json(os.path.join(DATA_DIR, "loads.json"), corpus)
    total = sum(entry["invoice"]["totalCents"] for entry in corpus)
    print(f"Rendered {len(corpus)} loads · {total / 100:,.2f} of invoiced freight")
    print(f"Documents: {DOCS_DIR}")
    print(f"Fixtures:  {os.path.join(DATA_DIR, 'loads.json')}")


if __name__ == "__main__":
    main()
