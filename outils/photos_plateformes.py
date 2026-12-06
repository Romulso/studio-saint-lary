#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Prepare le lot de photos a deposer sur Airbnb, Booking et l'office de tourisme.

    python3 outils/photos_plateformes.py

Produit ../photos-plateformes.zip : les memes photos que le site, numerotees
dans l'ordre de depot, avec un fichier de legendes a recopier. L'archive sort
du depot a dessein — elle n'a rien a faire sur un site public.

L'ordre compte : la premiere photo sert de couverture dans les resultats de
recherche, et c'est elle qui decide si quelqu'un clique. On montre d'abord
le sejour, puis la montagne et le feu, puis les autres pieces, puis la
residence, la terrasse, et les environs en dernier : un voyageur qui fait
defiler veut d'abord savoir ou il dort.

Jusqu'en decembre 2026 la couverture etait la terrasse avec ses transats.
En pleine vente des semaines d'hiver, la vitrine annoncait l'ete. La
couverture est donc le sejour en hiver, qui marche aussi bien en juillet.
EN JUIN, remonter le bloc TERRASSE juste apres le sejour : c'est a ce
moment-la que les transats et le petit dejeuner dehors font vendre.

Prerequis :  pip3 install pillow
"""

import os
import shutil
import sys
import zipfile

from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(RACINE, "images")
SORTIE = os.path.abspath(os.path.join(RACINE, ".."))

# Airbnb refuse ou affiche mal en dessous de 1024 x 683. Booking demande
# 2048 px de large pour ses grands formats mais accepte moins. On retient
# le seuil d'Airbnb, le plus contraignant des deux a l'entree.
MINI_LARGE, MINI_HAUT = 1024, 683

# (fichier source, nom de depot, legende)
LOT = [
    # --- Le logement : ce qu'on vient chercher -----------------------------
    ("sejour-ensemble-2026.jpg",   "couverture-sejour-hiver",  "Le séjour en hiver, au soleil du matin"),
    ("canape-vue.jpg",             "sejour-vue-montagne",      "Le séjour ouvert sur la baie vitrée et la montagne"),
    ("sejour-tv-2026.jpg",         "sejour-television",        "Côté télévision et coin cuisine, vu depuis la baie vitrée"),
    # --- Deux images qui disent « hiver » avant les details ----------------
    ("vue-montagne.jpeg",          "sommets-enneiges",         "Les sommets enneigés au-dessus de Saint-Lary"),
    ("residence-cheminee.jpg",     "residence-cheminee",       "Le feu dans la cheminée du salon commun"),
    # --- Le reste du studio ------------------------------------------------
    ("sejour-salon.jpg",           "sejour-canapes",           "Deux canapés, coin cuisine au fond"),
    ("sejour-table.jpg",           "sejour-table",             "La table et ses quatre chaises"),
    ("cuisine-plan-serre.jpg",     "cuisine",                  "Cuisine équipée : plaques, micro-ondes, lave-vaisselle"),
    ("salle-eau-2026.jpg",         "salle-eau",                "Salle d'eau rénovée, douche à l'italienne"),
    ("entree.jpg",                 "entree",                   "L'entrée, meuble à chaussures et patères"),
    # --- La residence ------------------------------------------------------
    ("residence-salon.jpeg",       "residence-salon",          "Le salon commun de la résidence"),
    ("residence-bar.jpeg",         "residence-bar",            "Le bar de la résidence"),
    ("residence-billard.jpeg",     "residence-billard",        "Le billard"),
    ("residence-accueil.jpeg",     "residence-accueil",        "Le hall d'accueil"),
    # --- TERRASSE : bloc a remonter en juin --------------------------------
    ("terrasse-transats.jpg",      "terrasse-transats",        "La terrasse face aux sommets de la vallée d'Aure"),
    ("terrasse-cafe.jpg",          "terrasse-petit-dejeuner",  "Petit déjeuner sur la terrasse"),
    ("terrasse-depuis-sejour.jpg", "terrasse-depuis-sejour",   "La terrasse vue depuis l'intérieur"),
    ("terrasse-soleil.jpg",        "terrasse-soleil",          "La terrasse au soleil, 9 m² plein ciel"),
    # --- Les environs, en dernier ------------------------------------------
    ("village-vallee.jpg",         "village-vallee",           "Le village et les prairies de la vallée, vus d'en haut"),
    ("lac-neige.jpg",              "lac-neige",                "Un lac d'altitude encore pris par la neige"),
    ("marmotte.jpg",               "marmotte",                 "Une marmotte au bord d'une route de montagne"),
]

ENTETE = """ORDRE DE DÉPÔT ET LÉGENDES — Le Balcon d'Aure
====================================================

Déposez les photos dans cet ordre : la première sert de couverture dans
les résultats de recherche, et c'est elle qui décide si quelqu'un clique.
Les légendes se saisissent une à une après l'envoi, dans Airbnb comme
dans Booking.

En juin, remontez le bloc terrasse juste après le séjour : c'est à ce
moment-là que les transats et le petit déjeuner dehors font vendre.

"""

PIED_TROP_PETITES = """
PHOTOS ÉCARTÉES, TROP PETITES POUR AIRBNB
=========================================

Airbnb demande au moins %d x %d pixels. Les photos ci-dessous sont en
dessous : elles ne sont pas dans l'archive, parce qu'une photo refusée ou
affichée floue fait plus de mal que son absence. Elles restent en ligne
sur le site, où elles sont servies à des tailles plus petites et passent
très bien.

À refaire avec le téléphone, en une fois, la prochaine fois que vous êtes
sur place :

""" % (MINI_LARGE, MINI_HAUT)


def main():
    dossier = os.path.join(SORTIE, "photos-plateformes")
    shutil.rmtree(dossier, ignore_errors=True)
    os.makedirs(dossier)

    retenues, ecartees = [], []
    for source, nom, legende in LOT:
        chemin = os.path.join(IMAGES, source)
        if not os.path.exists(chemin):
            sys.exit("Photo introuvable : %s" % source)
        with Image.open(chemin) as im:
            large, haut = im.size
        if large < MINI_LARGE or haut < MINI_HAUT:
            ecartees.append((source, nom, legende, large, haut))
        else:
            retenues.append((source, nom, legende, large, haut, chemin))

    lignes = [ENTETE]
    for rang, (source, nom, legende, large, haut, chemin) in enumerate(retenues, 1):
        cible = "%02d-%s.jpg" % (rang, nom)
        shutil.copy2(chemin, os.path.join(dossier, cible))
        lignes.append("%-34s %dx%d  %-8s %4d Ko\n    %s\n"
                      % (cible, large, haut,
                         "paysage" if large >= haut else "portrait",
                         os.path.getsize(chemin) // 1024, legende))

    if ecartees:
        lignes.append(PIED_TROP_PETITES)
        for source, nom, legende, large, haut in ecartees:
            lignes.append("%-30s %dx%d\n    %s\n" % (source, large, haut, legende))

    with open(os.path.join(dossier, "ordre-et-legendes.txt"), "w",
              encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lignes))

    archive = os.path.join(SORTIE, "photos-plateformes.zip")
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for fichier in sorted(os.listdir(dossier)):
            z.write(os.path.join(dossier, fichier), "photos-plateformes/" + fichier)
    shutil.rmtree(dossier)

    print("%s\n  %d photos retenues, %.1f Mo"
          % (archive, len(retenues), os.path.getsize(archive) / 1e6))
    for source, nom, legende, large, haut in ecartees:
        print("  ecartee : %-30s %dx%d, sous le minimum %dx%d"
              % (source, large, haut, MINI_LARGE, MINI_HAUT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
