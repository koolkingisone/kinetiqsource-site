"""Makes the public PDF copies of the draft contracts: python3 tools/agreements.py <folder with .docx> <output folder>
Notes meant for the author become neutral placeholders, and every page is marked as a draft for discussion."""
import pathlib, re, subprocess, sys, tempfile, zipfile
src, out = map(pathlib.Path, sys.argv[1:3])
FILES = {'01 Mutual NDA (English)': 'mutual-nda-draft-en', '01 Sekretessavtal (svenska)': 'sekretessavtal-utkast-sv', '02 Consulting Agreement': 'consulting-agreement-draft',
         '03 Project Order': 'project-order-draft', '04 Data Processing Agreement': 'data-processing-agreement-draft'}
TEXT = {
  '[Sole trader: your own full name, trading as KinetiqSource. Registered company: exact name with AB]': '[full legal name]',
  '[Enskild firma: ditt eget fullständiga namn, med firma KinetiqSource. Registrerat bolag: exakt namn med AB]': '[fullständigt namn]',
  '[personal identity no. or company reg. no.]': '[registration no.]',
  '[amount matched to the Provider’s insurance]': '[amount]',
  '[Insurer, type and limit, or “none at the date of signing”]': '[insurer, type and limit]',
  '[SE…01, or “not VAT registered”]': '[VAT no.]',
  '[“Approved for F-tax” only once Skatteverket has approved it]': '[tax status at signing]',
  'The Provider must check that every line is true before signing, and delete or change any that is not.': 'Proposed measures. They are confirmed or changed for each assignment before signing.',
  '[Linköping]': '[place]', '[Linköpings]': '[ort]',
}
HEAD = re.compile(r'(DRAFT|UTKAST) \d+ – [^<]*')
used, out_mark = set(), {'DRAFT': 'DRAFT FOR DISCUSSION – NOT FOR SIGNATURE', 'UTKAST': 'UTKAST FÖR DISKUSSION – EJ FÖR UNDERTECKNANDE'}
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for name, slug in FILES.items():
        copy = pathlib.Path(tmp, slug + '.docx'); marked = 0
        with zipfile.ZipFile(src / f'{name}.docx') as a, zipfile.ZipFile(copy, 'w', zipfile.ZIP_DEFLATED) as b:
            for item in a.infolist():
                data = a.read(item)
                if item.filename.startswith('word/') and item.filename.endswith('.xml'):
                    s = data.decode()
                    for k, v in TEXT.items():
                        if k in s: used.add(k); s = s.replace(k, v)
                    s, n = HEAD.subn(lambda m: out_mark[m[1]], s); marked += n
                    data = s.encode()
                b.writestr(item, data)
        assert marked, f'{name}: no draft marking found'
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(out), str(copy)], check=True, capture_output=True)
missing = set(TEXT) - used
assert not missing, f'text not found, check the originals: {missing}'
