"""Etimad's BoQ reader on the table shapes that used to be misread — exact values, hand-written, no model."""
from pathlib import Path

import pytest
from openpyxl import load_workbook

from booklet_lab import etimad as et
from booklet_lab import render

HEAD = "<thead><tr><th>مسلسل</th><th>رمز الصنف</th><th>البند</th><th>وحدة القياس</th>{qty}</tr>{second}</thead>"
ONE_YEAR = HEAD.format(qty='<th colspan="1">السنة الأولى</th>', second="<tr><th>الكمية</th><th>الكمية</th></tr>")
TWO_YEARS = HEAD.format(qty='<th colspan="1">السنة الأولى</th><th colspan="1">السنة الثانية</th>', second="<tr><th>الكمية</th><th>الكمية</th></tr>")


def booklet(tmp_path: Path, table: str) -> et.Booklet:
    p = tmp_path / "_كراسة.html"
    p.write_text(f'<h5><strong>68 - جدول الكميات والأسعار</strong></h5><h3 class="title">المواد</h3>{table}', encoding="utf-8")
    return et.read_booklet(p)


def lines(tmp_path, body: str, head: str = ONE_YEAR, attrs: str = 'summary="QT"'):
    return booklet(tmp_path, f"<table {attrs}>{head}<tbody>{body}</tbody></table>").boq


def row(*cells: str, tr: str = "<tr>") -> str:
    return tr + "".join(f"<td>{c}</td>" for c in cells) + "</tr>"


def test_rows_are_read_whatever_their_attributes(tmp_path):
    got = lines(tmp_path, row("1", "11111111", "كابل", "متر", "10") + row("2", "22222222", "مقبس", "عدد", "4", tr='<tr class="odd" data-i="2">'))
    assert [(ln.serial, ln.code, ln.name, ln.unit, ln.quantity) for ln in got] == [("1", "11111111", "كابل", "متر", 10.0), ("2", "22222222", "مقبس", "عدد", 4.0)]


def test_table_attributes_in_any_order(tmp_path):
    got = lines(tmp_path, row("1", "11111111", "كابل", "متر", "10"), attrs='class="t" summary="QT" id="x"')
    assert len(got) == 1 and got[0].quantity == 10.0


def test_heading_row_across_the_table_is_a_section_not_an_item(tmp_path):
    got = lines(tmp_path, '<tr><td colspan="5">أعمال الكهرباء</td></tr>' + row("1", "11111111", "كابل", "متر", "10"))
    assert [(ln.serial, ln.name, ln.quantity) for ln in got] == [("1", "كابل", 10.0)]
    assert got[0].extra.get("القسم") == "أعمال الكهرباء"


def test_rowspan_keeps_every_cell_under_its_column(tmp_path):
    body = '<tr><td>1</td><td>11111111</td><td>كابل</td><td rowspan="2">متر</td><td>10</td></tr><tr><td>2</td><td>22222222</td><td>سلك</td><td>7</td></tr>'
    got = lines(tmp_path, body)
    assert [(ln.name, ln.unit, ln.quantity) for ln in got] == [("كابل", "متر", 10.0), ("سلك", "متر", 7.0)]


def test_nested_table_does_not_cut_the_rest(tmp_path):
    body = row("1", "11111111", "كابل <table><tr><td>داخلي</td></tr></table>", "متر", "10") + row("2", "22222222", "مقبس", "عدد", "4")
    b = booklet(tmp_path, f'<table summary="QT">{ONE_YEAR}<tbody>{body}</tbody></table>')
    assert [ln.quantity for ln in b.boq] == [10.0, 4.0]
    assert b.boq_tables[0].problems                      # and it says a nested table was not read


def test_row_with_wrong_cell_count_is_reported_not_guessed(tmp_path):
    b = booklet(tmp_path, f'<table summary="QT">{ONE_YEAR}<tbody>{row("1", "11111111", "كابل", "10")}{row("2", "22222222", "مقبس", "عدد", "4")}</tbody></table>')
    assert [ln.name for ln in b.boq] == ["مقبس"]
    assert any("الصف 1" in x for x in b.boq_tables[0].problems)
    assert et.booklet_boq_problems([b.path])


@pytest.mark.parametrize("text,value", [("١٬٢٠٠", 1200), ("1 200", 1200), ("1 200", 1200), ("١٢٫٥", 12.5), ("1.200,50", 1200.5),
                                        ("1,200.50", 1200.5), ("25 يوم", 25), ("12.5", 12.5), ("3", 3)])
def test_number_reads_every_separator(text, value):
    assert et.number(text) == value


def test_number_none_when_no_digits():
    assert et.number("") is None and et.number("—") is None


def test_empty_period_is_not_the_same_as_the_filled_one(tmp_path):
    got = lines(tmp_path, row("1", "11111111", "كابل", "متر", "4", ""), head=TWO_YEARS)[0]
    assert got.per_year == [4.0, None] and not got.same_every_period and got.quantity == 4.0
    item = et.line_item(got)
    assert "السنة الأولى 4" in item["notes"] and "السنة الثانية —" in item["notes"]
    assert item["periods"] == [["السنة الأولى", "4"], ["السنة الثانية", ""]]


def test_multi_year_quantity_is_the_total_and_each_year_keeps_its_column(tmp_path):
    got = lines(tmp_path, row("1", "11111111", "كابل", "متر", "400", "400"), head=TWO_YEARS)[0]
    item = et.line_item(got)
    assert got.quantity == 800.0 and item["quantity"] == "800" and item["periods"] == [["السنة الأولى", "400"], ["السنة الثانية", "400"]]
    out = tmp_path / "boq.xlsx"
    render.write_boq({"project_name": "م", "entity": "", "tender_number": "", "items": [{**item, "specs": ""}]}, out)
    ws = load_workbook(out).active
    head = [c.value for c in ws[4]]
    data = [c.value for c in ws[6]]
    assert head[5] == "الكمية" and data[5] == 800
    assert head[9:11] == ["كمية السنة الأولى", "كمية السنة الثانية"] and data[9:11] == [400, 400]


def official(*rows):
    return [et.BoqLine(table="جدول الكميات", serial=str(i), code=c, name=n, description="", specs="", unit=u, per_year=[q], kind="items")
            for i, (c, n, u, q) in enumerate(rows, 1)]


def test_reconciliation_matches_by_code_not_by_position():
    items = [{"section": "أ", "item_no": "1", "description": "B", "unit": "", "quantity": "1", "notes": "رمز الصنف: 22222222"},
             {"section": "أ", "item_no": "2", "description": "A", "unit": "", "quantity": "1", "notes": "رمز الصنف: 11111111"}]
    out = et.keep_official(items, official(("11111111", "A", "عدد", 10.0), ("22222222", "B", "متر", 99.0)))
    assert [(it["description"], it["quantity"], it["unit"]) for it in out] == [("B", "99", "متر"), ("A", "10", "عدد")]


def test_reconciliation_keeps_a_real_second_section_and_adds_a_missed_line():
    items = [{"section": "المواد", "item_no": "1", "description": "A", "unit": "", "quantity": "5", "notes": "11111111"},
             {"section": "العمالة", "item_no": "1", "description": "فني", "unit": "فرد", "quantity": "3", "notes": ""}]
    out = et.keep_official(items, official(("11111111", "A", "عدد", 10.0), ("22222222", "B", "متر", 2.0)))
    assert [(it["section"], it["description"], it["quantity"]) for it in out] == [("المواد", "A", "10"), ("المواد", "B", "2"), ("العمالة", "فني", "3")]


def test_reconciliation_drops_the_second_copy_of_the_same_boq():
    items = [{"section": "جدول الكميات", "item_no": "1", "description": "A", "unit": "", "quantity": "5", "notes": "11111111"},
             {"section": "BILL OF QUANTITY", "item_no": "1", "description": "A en", "unit": "", "quantity": "5", "notes": ""}]
    out = et.keep_official(items, official(("11111111", "A", "عدد", 10.0)))
    assert [it["section"] for it in out] == ["جدول الكميات"]


def test_excel_keeps_source_text_as_text_and_reads_numbers_exactly(tmp_path):
    assert render.to_number("1,200") == 1200 and render.to_number("١٬٢٠٠") == 1200 and render.to_number("1,5") == 1.5
    assert render.to_number("حسب الطلب") == "حسب الطلب" and render.to_number("10-12") == "10-12"
    boq = {"project_name": "م", "entity": "", "tender_number": "", "items": [
        {"section": "أ", "item_no": "1", "description": "كابل", "specs": "", "unit": "متر", "quantity": "1,200", "notes": '=HYPERLINK("http://x","y")'}]}
    out = tmp_path / "boq.xlsx"
    render.write_boq(boq, out)
    ws = load_workbook(out).active
    cells = {c.value: c for r in ws.iter_rows() for c in r if c.value is not None}
    assert cells['=HYPERLINK("http://x","y")'].data_type == "s"
    assert 1200 in cells and cells[1200].data_type == "n"
