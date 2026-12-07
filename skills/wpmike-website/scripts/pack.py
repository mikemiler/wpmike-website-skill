#!/usr/bin/env python3
"""Pack a local website folder for WP Mike Websites and check it.

Usage: python3 pack.py <website folder> [output.zip]

Writes the ZIP next to the folder (default: <folder>/../wpmike-upload.zip), with index.html at its root.
Leaves out hidden files and folders, node_modules and other build or tool folders, and lists
what the hosting would reject. Exit code 1 when there are errors (nothing is written then).
Only the Python standard library is used.
"""
import os
import re
import sys
import zipfile

MAX_BYTES = 200 * 1024 * 1024
MAX_FILES = 2000
MAX_DEPTH = 8
ALLOWED = {
    'html', 'htm', 'css', 'js', 'mjs', 'map', 'json', 'xml', 'txt', 'webmanifest', 'ico', 'svg',
    'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp',
    'woff', 'woff2', 'ttf', 'otf', 'eot',
    'pdf', 'mp4', 'webm', 'ogg', 'mp3', 'm4a', 'wav', 'vtt', 'csv',
}
SKIP_DIRS = {'node_modules', '__pycache__', '__MACOSX', 'bower_components', '.git', '.svn', '.hg', '.idea', '.vscode'}
SKIP_FILES = {'Thumbs.db', 'desktop.ini', 'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
              'composer.json', 'composer.lock', 'wpmike-upload.zip'}
NAME_RE = re.compile(r'^[\w ._~()+@-]+$', re.UNICODE)
STORED = {'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'mp4', 'webm', 'mp3', 'm4a', 'ogg', 'woff', 'woff2', 'pdf'}
LINK_RE = re.compile(r'''(?:href|src)\s*=\s*["']([^"'#?]+)''', re.I)


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    root = os.path.abspath(sys.argv[1])
    if not os.path.isdir(root):
        print(f'ERROR: {root} is not a folder')
        return 1
    out = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(os.path.dirname(root), 'wpmike-upload.zip')
    if out.startswith(root + os.sep):
        print('ERROR: write the ZIP outside the website folder')
        return 1

    files, errors, skipped, warnings = [], [], [], []
    total = 0
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith('.') and d not in SKIP_DIRS)
        for name in sorted(filenames):
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, root).replace(os.sep, '/')
            if name.startswith('.') or name in SKIP_FILES or os.path.islink(path):
                skipped.append(rel)
                continue
            ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
            if ext not in ALLOWED:
                kind = 'server code, it does not run on this hosting' if ext in {'php', 'phtml', 'cgi', 'pl', 'py', 'rb', 'sh', 'asp', 'aspx', 'jsp'} else 'file type not allowed'
                skipped.append(f'{rel} ({kind})')
                continue
            if any(not NAME_RE.match(part) for part in rel.split('/')):
                errors.append(f'{rel}: name with characters that are not allowed (use letters, digits, space, . _ ~ ( ) + @ -)')
                continue
            if rel.count('/') >= MAX_DEPTH:
                errors.append(f'{rel}: folders nested deeper than {MAX_DEPTH} levels')
                continue
            if re.search(r'\.(php\d?|phtml|cgi|pl|py|rb|sh|asp|aspx|jsp)\.', name, re.I):
                errors.append(f'{rel}: double extension with server code')
                continue
            files.append(rel)
            total += os.path.getsize(path)

    if 'index.html' not in files and 'index.htm' not in files:
        errors.append('index.html is missing at the top of the folder')
    if len(files) > MAX_FILES:
        errors.append(f'{len(files)} files, at most {MAX_FILES} are allowed')
    if total > MAX_BYTES:
        errors.append(f'{total / 1048576:.1f} MB, at most 200 MB are allowed')

    # Links to local files that do not exist (exact case, like on the server)
    present = set(files)
    for rel in files:
        if not rel.lower().endswith(('.html', '.htm')):
            continue
        try:
            html = open(os.path.join(root, rel), encoding='utf-8', errors='replace').read()
        except OSError:
            continue
        if re.search(r'<\?php', html, re.I):
            warnings.append(f'{rel}: contains PHP code, it is not executed')
        if re.search(r'<form[^>]+action\s*=\s*["\'][^"\']*\.php', html, re.I):
            warnings.append(f'{rel}: form sends to PHP, use a form service or mailto: instead')
        base = os.path.dirname(rel)
        for url in LINK_RE.findall(html):
            url = url.strip()
            if re.match(r'^(?:[a-z][a-z0-9+.-]*:|//)', url, re.I) or not url:
                continue
            target = os.path.normpath(os.path.join(base, url.lstrip('/')) if not url.startswith('/') else url.lstrip('/')).replace(os.sep, '/')
            if url.endswith('/') or target in ('.', ''):
                target = (target.rstrip('/') + '/index.html').lstrip('./') if target not in ('.', '') else 'index.html'
            if target in present or target + '/index.html' in present or target + '.html' in present:
                continue
            match = next((f for f in present if f.lower() == target.lower()), None)
            warnings.append(f'{rel}: link to {url} ' + (f'differs in upper/lower case from {match}' if match else 'points to a file that does not exist'))

    print(f'Website folder: {root}')
    print(f'Files to upload: {len(files)}, {total / 1048576:.1f} MB')
    if skipped:
        print(f'\nLeft out ({len(skipped)}):')
        for s in skipped[:40]:
            print(f'  - {s}')
        if len(skipped) > 40:
            print(f'  ... and {len(skipped) - 40} more')
    if warnings:
        print(f'\nHints ({len(warnings)}):')
        for w in warnings[:40]:
            print(f'  - {w}')
        if len(warnings) > 40:
            print(f'  ... and {len(warnings) - 40} more')
    if errors:
        print(f'\nErrors ({len(errors)}), nothing was packed:')
        for e in errors:
            print(f'  - {e}')
        return 1

    with zipfile.ZipFile(out, 'w') as z:
        for rel in files:
            ext = rel.rsplit('.', 1)[-1].lower()
            z.write(os.path.join(root, rel), rel, compress_type=zipfile.ZIP_STORED if ext in STORED else zipfile.ZIP_DEFLATED)
    print(f'\nZIP: {out} ({os.path.getsize(out)} bytes)')
    print('Next: get_upload_url with size_bytes = that number, upload, then import_upload.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
