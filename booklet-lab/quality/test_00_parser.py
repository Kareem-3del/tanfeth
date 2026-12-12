"""The ground-truth reader itself, on a small page shaped like Etimad's (runs without any tender on disk)."""
import etimad_truth as et

PAGE = """<html><body>
<h4 class="x">اسم المنافسة: <span>توريد معدات</span></h4>
<h4 class="x">رقم الكراسة: <span>T/1/2026</span></h4>
<h4 class="x">تاريخ طرح الكراسة: <span class="text-success">07&#x200f;/06&#x200f;/1448</span></h4>
<h4 class="text-success"><strong>&#x627;&#x644;&#x642;&#x633;&#x645; &#x627;&#x644;&#x623;&#x648;&#x644; : &#x645;&#x642;&#x62F;&#x645;&#x629;</strong></h4>
<h5 id="a"><strong>41 - &#x627;&#x644;&#x636;&#x645;&#x627;&#x646; &#x627;&#x644;&#x627;&#x628;&#x62A;&#x62F;&#x627;&#x626;&#x64A; </strong></h5>
<div><p>على المتنافس تقديم الضمان الابتدائي بنسبة 1 بالمائة</p></div>
<h5 id="b"><strong>68 - جدول الكميات والأسعار </strong></h5>
<div><h3 class="title text-primary"><span> توريد عام المواد </span></h3>
<h3 class="title text-primary"><span> اسم الجدول </span></h3>
<table summary="QT"><thead>
<tr><th rowspan="2">مسلسل</th><th rowspan="2">رمز الصنف</th><th rowspan="2">البند</th><th rowspan="2">وحدة القياس</th>
<th rowspan="2">وصف البند</th><th colspan="2">السنة الأولى</th><th colspan="2">السنة الثانية</th></tr>
<tr><th>الكمية</th><th>سعر الوحدة</th><th>الكمية</th><th>سعر الوحدة</th></tr></thead>
<tbody><tr><td> 1 </td><td> 27111802 </td><td> ميزان </td><td> PC </td><td> ميزان ماء </td><td> ٤ </td><td></td><td> 4 </td><td></td></tr>
<tr><td> 2 </td><td> 41112412 </td><td> مقياس ضغط </td><td> PC </td><td> مقياس </td><td> 2 </td><td></td><td> 3 </td><td></td></tr></tbody></table></div>
<h5 id="c"><strong>70 - الأصناف والمواد </strong></h5>
<div><table summary="QT"><thead><tr><th rowspan="2">مسلسل</th><th rowspan="2">البند</th></tr></thead>
<tbody><tr><td>1</td><td>ميزان</td></tr></tbody></table></div>
<h4><strong>القسم العاشر : الشروط الخاصة</strong></h4><div><p>• مدة المشروع (25) يوم.</p></div>
</body></html>"""


def booklet(tmp_path):
    p = tmp_path / "_كراسة.html"
    p.write_text(PAGE, encoding="utf-8")
    return et.read_booklet(p)


def test_cover_fields(tmp_path):
    b = booklet(tmp_path)
    assert (b.name, b.booklet_no, b.issue_date) == ("توريد معدات", "T/1/2026", "07/06/1448")


def test_clauses_are_numbered_and_decoded(tmp_path):
    b = booklet(tmp_path)
    assert b.title(41) == "الضمان الابتدائي"
    assert "بنسبة 1 بالمائة" in b.clause(41)
    assert b.by_title("الضمان", "الابتدائي")[0] == 41


def test_parts_are_split_from_clauses(tmp_path):
    b = booklet(tmp_path)
    assert "القسم العاشر : الشروط الخاصة" in b.parts
    assert "(25) يوم" in b.parts["القسم العاشر : الشروط الخاصة"]
    assert "الشروط الخاصة" not in b.clause(70)


def test_boq_table_reads_year_groups(tmp_path):
    b = booklet(tmp_path)
    assert [t.clause for t in b.boq_tables] == [68]
    assert [t.clause for t in b.spec_tables] == [70]
    t = b.boq_tables[0]
    assert t.title == "توريد عام المواد"
    assert t.years == ["السنة الأولى", "السنة الثانية"]
    first, second = b.boq
    assert (first.serial, first.code, first.unit, first.per_year, first.quantity) == ("1", "27111802", "PC", [4.0, 4.0], 8.0)
    assert second.per_year == [2.0, 3.0] and second.quantity == 5.0   # the quantity is the total over the periods


def test_norm_folds_arabic_variants():
    assert et.norm("إسمنت") == et.norm("اسمنت")
    assert et.norm("مدة ٢٥ يوماً") == et.norm("مده 25 يوما")


def test_number_reads_arabic_digits_and_separators():
    assert et.number("١٬٢٠٠") == 1200 and et.number("1,200.50") == 1200.5
    assert et.number("25 يوم") == 25 and et.number("") is None


def test_split_date_separates_calendars():
    assert et.split_date("21/11/2026 11‏/06‏/1448 09:59 AM") == ("21/11/2026", "11/06/1448")


def test_report_reads_dates(tmp_path):
    p = tmp_path / "r.html"
    p.write_text("<div>الجهة الحكومية</div><div>وزارة</div><div>المعلومات الأساسية</div>"
                 "<div>إسم المنافسة: س</div><div>رقم المنافسة: 12</div><div>قيمة المنافسة</div><div>0.00</div>"
                 "<div>الغاية من المنافسة</div><div>غ</div>"
                 "<div>اخر موعد لإستلام العروض</div><div>التاريخ: 11/06/1448</div><div>الموافق: 21/11/2026</div>"
                 "<div>تاريخ و وقت فتح العروض</div>", encoding="utf-8")
    r = et.read_report(p)
    assert (r.entity, r.name, r.number) == ("وزارة", "س", "12")
    assert r.dates["اخر موعد لإستلام العروض"] == ("11/06/1448", "21/11/2026")


def test_real_booklet_boq_matches_values_keyed_by_hand():
    """Tender 261139005967, first BoQ table, read by eye from the page source — independent of the reader under test."""
    import pytest
    from conftest import SAMPLES
    found = sorted((SAMPLES / "261139005967").rglob("*كراسة*.html"))
    if not found:
        pytest.skip("sample 261139005967 is not on this machine")
    b = et.read_booklet(found[0])
    table = b.boq_tables[0]
    got = [(ln.serial, ln.code, ln.name, ln.unit, ln.quantity) for ln in b.boq if ln.table == table.title][:4]
    assert got == [("1", "22101607", "رصاصة اسفلت", "عدد", 2.0), ("2", "22101523", "جرافات بعجلات", "عدد", 2.0),
                   ("3", "22101528", "آلة التحميل", "رد", 100.0), ("4", "25101610", "شاحنات مياه", "رد", 15.0)]
    assert not table.problems
