"""
TOMIC PRESS RWANDA Ltd - Virtual Network Printer
1) RAW JetDirect Print Spooler on TCP 127.0.0.1:9100
2) Live SNMPv2c Printer-MIB Agent on UDP 127.0.0.1:1161 (RFC 3805 / RFC 1213)
   Responds to real SNMP4J GET requests for:
   - 1.3.6.1.2.1.1.1.0             (sysDescr)
   - 1.3.6.1.2.1.25.3.5.1.1.1      (hrPrinterStatus: 3=idle)
   - 1.3.6.1.2.1.43.10.2.1.4.1.1   (prtMarkerLifeCount: total page counter)
   - 1.3.6.1.2.1.43.11.1.1.9.1.1   (prtMarkerSuppliesLevel: toner %)
   - 1.3.6.1.2.1.43.8.2.1.10.1.1   (prtInputCurrentLevel: paper %)
"""

import datetime
import os
import re
import socket
import threading

HOST = "127.0.0.1"
PRINT_PORT = 9100
SNMP_PORT = 1161
SPOOL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "spool")

STATE_LOCK = threading.Lock()
PRINTER_STATE = {
    "sysDescr": "Virtual JetDirect Printer (RAW-9100 + SNMPv2c)",
    "status": 3,       # 3 = idle/online
    "page_counter": 6,
    "toner_pct": 98,
    "paper_pct": 95,
}


def handle_print_client(conn: socket.socket, addr):
    chunks = []
    try:
        while True:
            data = conn.recv(4096)
            if not data:
                break
            chunks.append(data)
    finally:
        conn.close()

    payload = b"".join(chunks).decode("utf-8", errors="replace").strip()
    if not payload:
        return

    pages_match = re.search(r"Pages:\s*(\d+)\s*x\s*(\d+)", payload)
    printed_pages = int(pages_match.group(1)) * int(pages_match.group(2)) if pages_match else 1

    with STATE_LOCK:
        PRINTER_STATE["page_counter"] += printed_pages
        PRINTER_STATE["toner_pct"] = max(5, PRINTER_STATE["toner_pct"] - max(1, printed_pages // 40))
        PRINTER_STATE["paper_pct"] = max(5, PRINTER_STATE["paper_pct"] - max(1, printed_pages // 25))

    os.makedirs(SPOOL_DIR, exist_ok=True)
    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    out_path = os.path.join(SPOOL_DIR, f"print_{ts}.txt")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("============================================================\n")
        f.write("  VIRTUAL NETWORK PRINTER (RAW PORT 9100 OUTPUT)          \n")
        f.write("============================================================\n")
        f.write(payload + "\n")
        f.write("============================================================\n")

    print(f"[VIRTUAL PRINTER :9100] Printed {printed_pages} page(s) from {addr[0]} -> {os.path.basename(out_path)}")


# --- Minimal ASN.1 BER Codec for SNMPv2c GetRequest / GetResponse ---

def _read_len(buf: bytes, idx: int):
    first = buf[idx]
    idx += 1
    if first < 0x80:
        return first, idx
    num_bytes = first & 0x7F
    val = int.from_bytes(buf[idx:idx + num_bytes], "big")
    return val, idx + num_bytes


def _read_tlv(buf: bytes, idx: int):
    tag = buf[idx]
    length, idx = _read_len(buf, idx + 1)
    val = buf[idx:idx + length]
    return tag, val, idx + length


def _encode_len(length: int) -> bytes:
    if length < 0x80:
        return bytes([length])
    b = length.to_bytes((length.bit_length() + 7) // 8, "big")
    return bytes([0x80 | len(b)]) + b


def _tlv(tag: int, content: bytes) -> bytes:
    return bytes([tag]) + _encode_len(len(content)) + content


def _encode_int(val: int) -> bytes:
    if val == 0:
        return _tlv(0x02, b"\x00")
    raw = val.to_bytes((val.bit_length() + 8) // 8, "big", signed=True)
    return _tlv(0x02, raw)


def _decode_oid(raw: bytes) -> str:
    if not raw:
        return ""
    arcs = [raw[0] // 40, raw[0] % 40]
    val = 0
    for b in raw[1:]:
        val = (val << 7) | (b & 0x7F)
        if not (b & 0x80):
            arcs.append(val)
            val = 0
    return ".".join(str(a) for a in arcs)


def _encode_oid(oid: str) -> bytes:
    parts = [int(p) for p in oid.split(".")]
    out = bytearray([parts[0] * 40 + parts[1]])
    for p in parts[2:]:
        if p == 0:
            out.append(0)
        else:
            chunks = []
            while p > 0:
                chunks.append(p & 0x7F)
                p >>= 7
            chunks.reverse()
            for i, c in enumerate(chunks):
                out.append(c | (0x80 if i < len(chunks) - 1 else 0))
    return _tlv(0x06, bytes(out))


def build_snmp_response(packet: bytes) -> bytes | None:
    try:
        tag, msg_body, _ = _read_tlv(packet, 0)
        if tag != 0x30:
            return None
        _, ver_raw, pos = _read_tlv(msg_body, 0)
        _, comm_raw, pos = _read_tlv(msg_body, pos)
        pdu_tag, pdu_body, _ = _read_tlv(msg_body, pos)
        if pdu_tag not in (0xA0, 0xA1):  # GetRequest / GetNextRequest
            return None

        _, req_id_raw, pos = _read_tlv(pdu_body, 0)
        _, _, pos = _read_tlv(pdu_body, pos)  # error-status
        _, _, pos = _read_tlv(pdu_body, pos)  # error-index
        _, varbind_list_raw, _ = _read_tlv(pdu_body, pos)

        with STATE_LOCK:
            oid_map = {
                "1.3.6.1.2.1.1.1.0": ("str", PRINTER_STATE["sysDescr"]),
                "1.3.6.1.2.1.25.3.5.1.1.1": ("int", PRINTER_STATE["status"]),
                "1.3.6.1.2.1.43.10.2.1.4.1.1": ("int", PRINTER_STATE["page_counter"]),
                "1.3.6.1.2.1.43.11.1.1.9.1.1": ("int", PRINTER_STATE["toner_pct"]),
                "1.3.6.1.2.1.43.8.2.1.10.1.1": ("int", PRINTER_STATE["paper_pct"]),
            }

        resp_varbinds = bytearray()
        vpos = 0
        while vpos < len(varbind_list_raw):
            _, vb_raw, vpos = _read_tlv(varbind_list_raw, vpos)
            _, oid_raw, _ = _read_tlv(vb_raw, 0)
            oid_str = _decode_oid(oid_raw)
            if oid_str in oid_map:
                kind, val = oid_map[oid_str]
                val_tlv = _tlv(0x04, str(val).encode("utf-8")) if kind == "str" else _encode_int(int(val))
            else:
                val_tlv = _tlv(0x80, b"")  # noSuchObject
            resp_varbinds += _tlv(0x30, _encode_oid(oid_str) + val_tlv)

        pdu_content = (
            _tlv(0x02, req_id_raw)
            + _encode_int(0)
            + _encode_int(0)
            + _tlv(0x30, bytes(resp_varbinds))
        )
        msg_content = _tlv(0x02, ver_raw) + _tlv(0x04, comm_raw) + _tlv(0xA2, pdu_content)
        return _tlv(0x30, msg_content)
    except Exception as exc:
        print(f"[SNMP AGENT] Parse error: {exc}")
        return None


def start_snmp_agent():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp:
        udp.bind((HOST, SNMP_PORT))
        print(f"[SNMPv2c AGENT] Listening on udp://{HOST}:{SNMP_PORT} (Printer-MIB OIDs active)")
        while True:
            data, addr = udp.recvfrom(4096)
            resp = build_snmp_response(data)
            if resp:
                udp.sendto(resp, addr)


def start_server():
    os.makedirs(SPOOL_DIR, exist_ok=True)
    threading.Thread(target=start_snmp_agent, daemon=True).start()
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as srv:
        srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        srv.bind((HOST, PRINT_PORT))
        srv.listen(16)
        print(f"[VIRTUAL PRINTER] Listening on tcp://{HOST}:{PRINT_PORT} (spool: {SPOOL_DIR})")
        while True:
            conn, addr = srv.accept()
            threading.Thread(target=handle_print_client, args=(conn, addr), daemon=True).start()


if __name__ == "__main__":
    start_server()
