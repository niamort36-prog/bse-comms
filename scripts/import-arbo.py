# Importe l'arborescence Excel (« BSE COMMS - Détail arborescence.xlsx ») dans src/data/arbo.json.
# Remplace les catégories 1 à 4 (SITREP, RENS, ORDRE, REQUÊTE) ; garde URGENCE, CUSTOM et les réponses rapides.
#   python scripts/import-arbo.py "chemin/vers/fichier.xlsx"
# Chaque feuille de l'arbre reçoit une « phrase » (colonne REMARQUE) ; « X » y est remplacé par la
# valeur saisie dans l'écran de variable (grille, POI, unité, nombre, durée, heure…).
import json, re, sys
from pathlib import Path
import openpyxl

sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent.parent
ARBO = ROOT / 'src' / 'data' / 'arbo.json'

# Écrans de variables → listes de arbo.json
SCREENS = {
    'ECRAN GRILLE': 'GRILLE', 'ECRAN LISTE POI': 'POI', 'ECRAN LISTE UNIT': 'UNITE_X',
    'ECRAN NOMBRE': 'NOMBRE', 'ECRAN POURCENTAGE': 'POURCENTAGE', 'ECRAN DISTANCE': 'DISTANCE_M',
    'ECRAN DIRECTION': 'DIRECTION', 'ECRAN DUREE': 'DUREE', 'ECRAN DURÉE': 'DUREE', 'ECRAN HEURE': 'HEURE',
}
VAR_LISTS = {
    'GRILLE': {'titre': 'GRILLE', 'type': 'grille', 'prefixe': 'en'},
    'POI': {'titre': "POINT D'INTÉRÊT", 'dynamique': 'LIEU', 'prefixe': '', 'choix': []},
    'UNITE_X': {'titre': 'UNITÉ', 'dynamique': 'UNITE', 'prefixe': 'unité', 'choix': []},
    'NOMBRE': {'titre': 'NOMBRE', 'type': 'molette', 'min': 0, 'max': 50, 'pas': 1, 'defaut': 1,
               'raccourcis': [1, 2, 3, 5, 10], 'unite': '', 'prefixe': 'nombre :'},
    'POURCENTAGE': {'titre': 'POURCENTAGE', 'type': 'molette', 'min': 0, 'max': 100, 'pas': 5, 'defaut': 50,
                    'raccourcis': [10, 25, 50, 75, 90], 'unite': '%', 'prefixe': 'à'},
    'DISTANCE_M': {'titre': 'DISTANCE', 'type': 'jauge', 'min': 0, 'max': 500, 'defaut': 50, 'unite': 'm', 'prefixe': 'à'},
    'DIRECTION': {'titre': 'DIRECTION', 'type': 'direction', 'prefixe': 'direction', 'oral_prefixe': 'direction'},
    'DUREE': {'titre': 'DURÉE', 'type': 'molette', 'min': 0, 'max': 120, 'pas': 5, 'defaut': 10,
              'raccourcis': [5, 10, 15, 30, 60], 'unite': 'mn', 'prefixe': 'dans'},
    'HEURE': {'titre': 'HEURE', 'type': 'heure', 'prefixe': 'à'},
}

# Phrases réécrites (REMARQUE vide, fautive, ou « X » sans écran de variable)
ORDRE_VERBES = {1: 'avancer / progresser vers', 2: 'attaquer / capturer', 3: 'défendre / tenir',
                4: 'se replier / évacuer vers', 5: 'transporter / escorter vers', 6: 'rechercher autour de'}
ORDRE_LIEUX = {1: 'sa position actuelle', 2: 'la position X', 3: 'la position X', 4: 'le QG / la base',
               5: 'le dernier point de ralliement'}
OVERRIDES = {
    '142': "Mon unité est partiellement opérationnelle à X",
    '1443': "Mon unité compte X membres hors de combat",
    '342': "Votre unité doit se préparer (délai X)",
    '343': "Votre unité doit attendre X",
    '344': "Votre unité doit rester en réserve pendant X",
    '345': "Votre unité doit relever l'unité X",
    '346': "Votre unité doit se synchroniser avec l'unité X",
    '3413': "Votre unité doit passer à l'action dans X",
    '3414': "Votre unité doit passer à l'action à X",
    '413': "Je demande des informations sur le point d'intérêt X",
    '434': "Je demande à l'unité X de se replier",
}
# Phrases des nœuds intermédiaires (utilisées si l'étape suivante est ignorée)
INTERMEDIATE = {
    '144': "Mon unité a des membres hors de combat", '1442': "Mon spécialiste est hors de combat",
    '145': "Mon unité a du matériel hors de combat", '146': "Mon unité a un problème de liaison radio",
    '323': "Votre unité doit flanquer", '341': "Votre unité doit passer à l'action",
    '433': "Je demande à l'unité X de flanquer", '453': "Je demande un spécialiste",
}


def fix_phrase(code, phrase, vars_):
    if code in OVERRIDES:
        return OVERRIDES[code]
    if code.startswith('31') and len(code) == 4:
        verbe, lieu = ORDRE_VERBES[int(code[2])], ORDRE_LIEUX[int(code[3])]
        s = f"Votre unité doit {verbe} {lieu}"
        return s.replace(' de le ', ' du ').replace(' de la position', ' de la position')
    p = (phrase or '').strip()
    if 'GRILLE' in vars_:
        p = p.replace('cette position', 'la position X')
    p = re.sub(r'(le )?point de ralliement X', 'le dernier point de ralliement', p)
    p = p.replace('au le dernier', 'au dernier').replace('sur le le', 'sur le')
    p = p.replace('identifée', 'identifiée').replace('dés que', 'dès que').replace('régles', 'règles').replace('une accès', 'un accès')
    return p


def parse_label(s):
    m = re.match(r'\s*(\d+)\.\s*(.+?)\s*$', s, re.S)
    return int(m.group(1)), re.sub(r'\s+', ' ', m.group(2))


def load(xlsx):
    ws = openpyxl.load_workbook(xlsx, data_only=True)['Arbo structurée']
    cats = {}
    path = [None] * 10  # nœud courant par colonne
    for r in ws.iter_rows(min_row=3, values_only=True):
        cells = ['' if c is None else str(c).strip() for c in r[:10]]
        if not any(cells[2:]):
            continue
        remark = cells[1]
        leaf = None
        vars_ = []
        for col in range(2, 10):
            v = cells[col]
            if not v:
                continue
            if v.upper().startswith('ECRAN'):
                vars_.append(SCREENS[re.sub(r'\s+', ' ', v.upper())])
                continue
            code, label = parse_label(v)
            if col == 2:
                node = cats.setdefault(code, {'code': code, 'bouton': label, 'children': []})
            else:
                parent = path[col - 1]
                node = next((c for c in parent['children'] if c['code'] == code), None)
                if not node:
                    node = {'code': code, 'bouton': label, 'children': []}
                    parent['children'].append(node)
            path[col] = node
            for k in range(col + 1, 10):
                path[k] = None
            leaf = node
        if leaf is None:  # ligne sans option : variables du dernier nœud
            leaf = next(p for p in reversed(path) if p)
        leaf.setdefault('vars', [])
        for v in vars_:
            if v not in leaf['vars']:
                leaf['vars'].append(v)
        if remark and 'remark' not in leaf:
            leaf['remark'] = remark
    return cats


def adjust(cats):
    """Cas particuliers du fichier : écrans hérités de cellules fusionnées, option implicite."""
    s = cats[1]
    eff = next(n for n in s['children'] if n['code'] == 4)['children']  # 1.4 CAPACITÉ
    pb_eff = next(n for n in eff if n['code'] == 4)  # 4. PROBLÈME EFFECTIF (+ ECRAN NOMBRE)
    pb_eff['vars'] = []
    pb_eff['children'].append({'code': 3, 'bouton': 'MEMBRES HORS DE COMBAT', 'children': [], 'vars': ['NOMBRE']})
    pb_mat = next(n for n in eff if n['code'] == 5)  # 5. PROBLÈME MATÉRIEL : NOMBRE pour les 3 options
    for c in pb_mat['children']:
        c['vars'] = ['NOMBRE']
    # 4.3.3 FLANQUER : « l'unité X » sans écran d'unité dans le fichier → ajouté
    req = next(n for n in cats[4]['children'] if n['code'] == 3)
    for c in next(n for n in req['children'] if n['code'] == 3)['children']:
        c['vars'] = ['UNITE_X']


def build(cats):
    listes = dict(VAR_LISTS)

    def choice(node, code_path):
        code = code_path + str(node['code'])
        c = {'code': node['code'], 'bouton': node['bouton'], 'texte': node['bouton'].lower()}
        vars_ = node.get('vars', [])
        if node['children']:
            lid = f'OPT_{code}'
            listes[lid] = {'titre': node['bouton'], 'prefixe': '', 'jonction': ', ',
                           'choix': [choice(ch, code) for ch in node['children']]}
            c['suite'] = [lid] + vars_
            c['phrase'] = INTERMEDIATE.get(code) or common_phrase(node, code)
        else:
            c['suite'] = vars_
            c['phrase'] = fix_phrase(code, node.get('remark'), vars_)
            if not c['phrase']:
                raise SystemExit(f'Phrase manquante pour {code} {node["bouton"]}')
        return c

    def leaf_phrases(node, code):
        if not node['children']:
            return [fix_phrase(code, node.get('remark'), node.get('vars', []))]
        return [p for ch in node['children'] for p in leaf_phrases(ch, code + str(ch['code']))]

    def common_phrase(node, code):
        words = [p.split() for p in leaf_phrases(node, code)]
        out = []
        for ws in zip(*words):
            if len(set(ws)) > 1:
                break
            out.append(ws[0])
        while out and out[-1] in ('sur', 'à', 'au', 'vers', 'de', 'la', 'le', "l'", "d'", 'une', 'un', 'des', 'du', 'autour'):
            out.pop()
        return ' '.join(out)

    result = []
    for cat in sorted(cats.values(), key=lambda c: c['code']):
        sujets = []
        for s in cat['children']:
            sc = str(cat['code']) + str(s['code'])
            sujets.append({'code': s['code'], 'bouton': s['bouton'],
                           'choix': [choice(i, sc) for i in s['children']], 'suite': []})
        result.append((cat['code'], sujets))
    return result, listes


def main():
    xlsx = sys.argv[1]
    cats = load(xlsx)
    adjust(cats)
    built, listes = build(cats)
    arbo = json.loads(ARBO.read_text(encoding='utf-8'))
    for code, sujets in built:
        cat = next(c for c in arbo['categories'] if c['code'] == code)
        cat['sujets'] = sujets
        cat.pop('choix', None)
        cat.pop('suite', None)
    # Listes : celles de l'Excel + celles encore utilisées (URGENCE → LIEU)
    keep = {k: v for k, v in arbo['listes'].items() if k in ('LIEU',)}
    arbo['listes'] = {**keep, **listes}
    arbo['version'] = '1.0'
    ARBO.write_text(json.dumps(arbo, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    n = sum(len(s['choix']) for _, ss in built for s in ss)
    print(f'arbo.json : {len(built)} catégories importées, {n} informations, {len(listes)} listes.')


if __name__ == '__main__':
    main()
