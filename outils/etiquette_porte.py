#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Petite plaque de porte, 100 x 70 mm : le nom et un QR code vers le site.

    python3 outils/etiquette_porte.py

Produit images/etiquette-porte.png en 1181 x 827 px, soit 100 x 70 mm a
300 points par pouce. En PNG et non en JPEG : la compression JPEG bave
sur les angles vifs du QR code et sur le texte fin.

C'est la petite soeur de la plaque A5 (outils/plaque_porte.py). L'A5 est
une affiche : une photo plein cadre, faite pour un panneau d'affichage ou
une vitrine. Celle-ci est une plaque : discrete, posable sur une porte
paliere sans ressembler a une publicite, et acceptable par la plupart des
reglements de copropriete.

Trois choix assumes :

  - Pas de photo. A cette taille une photo devient une vignette illisible
    et mange la place du QR code, qui est la seule chose a flasher.
  - Pas de numero de telephone. Sur une porte de couloir il est lisible
    par n'importe qui et ne peut plus etre retire. Le site porte deja le
    formulaire de contact.
  - Le QR code mene a l'accueil du site, pas a la page des tarifs. Celui
    qui passe dans le couloir ne connait pas encore le studio : il faut
    d'abord lui montrer, le prix vient ensuite. Pour le faire pointer
    ailleurs, changer URL ci-dessous.

Prerequis :  pip3 install qrcode pillow
"""

import os

import qrcode
from PIL import Image, ImageDraw, ImageFont

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(RACINE, "images")

PPP = 300


def mm(valeur):
    """Millimetres vers pixels, a 300 points par pouce."""
    return round(valeur * PPP / 25.4)


LARGEUR_MM, HAUTEUR_MM = 100, 70
L, H = mm(LARGEUR_MM), mm(HAUTEUR_MM)

URL = "https://lebalcondaure.fr/"

# La palette du site, reprise telle quelle depuis style.css
NUIT = (7, 16, 25)
LAITON = (201, 168, 106)
LAITON_CLAIR = (224, 200, 148)
DOUX = (157, 177, 196)
BLANC = (255, 255, 255)

AVENIR = "/System/Library/Fonts/Avenir Next.ttc"
OPTIMA = "/System/Library/Fonts/Optima.ttc"


def fonte(taille, gras=False, serif=False):
    if serif:
        return ImageFont.truetype(OPTIMA, taille, index=3 if gras else 0)
    return ImageFont.truetype(AVENIR, taille, index=5 if gras else 0)


def largeur(d, texte, f, espacement=0):
    if not espacement:
        return d.textlength(texte, font=f)
    return sum(d.textlength(c, font=f) + espacement for c in texte) - espacement


def ecrire(d, xy, texte, f, couleur, espacement=0):
    """Ecrit, en espacant les lettres si besoin, et rend le x d'arrivee."""
    x, y = xy
    if not espacement:
        d.text((x, y), texte, font=f, fill=couleur)
        return x + d.textlength(texte, font=f)
    for lettre in texte:
        d.text((x, y), lettre, font=f, fill=couleur)
        x += d.textlength(lettre, font=f) + espacement
    return x


def taille_pour(d, texte, cible, gras=False, serif=False, espacement=0):
    """Cherche la taille de police qui donne exactement la largeur voulue.

    La largeur d'un texte est quasi proportionnelle a la taille : on part
    d'une mesure a 100, on met a l'echelle, puis on affine de un en un.
    """
    reference = 100
    mesure = largeur(d, texte, fonte(reference, gras, serif),
                     espacement * reference / 100 if espacement else 0)
    taille = max(8, round(reference * cible / mesure))
    while taille > 8:
        esp = espacement * taille / 100 if espacement else 0
        if largeur(d, texte, fonte(taille, gras, serif), esp) <= cible:
            break
        taille -= 1
    return taille


QUIET = 4          # modules de blanc exiges autour d'un QR code


def qr_code(cote_vise):
    """QR code net, et la marge blanche que la norme lui impose.

    Le cote final est un multiple exact du nombre de modules, sans quoi
    le redimensionnement rendrait des modules de largeurs inegales et
    certains lecteurs caleraient.

    Rend (image, marge_en_pixels). La marge vaut quatre modules : c'est
    la « zone de silence » de la norme ISO. En dessous, beaucoup de
    lecteurs ne trouvent plus les trois carres de reperage.
    """
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q,
                       box_size=10, border=0)
    qr.add_data(URL)
    qr.make(fit=True)
    modules = qr.modules_count
    pas = max(1, round(cote_vise / modules))
    im = qr.make_image(fill_color="black", back_color="white").convert("RGB")
    return im.resize((modules * pas, modules * pas), Image.NEAREST), pas * QUIET


def etiquette():
    im = Image.new("RGB", (L, H), NUIT)
    d = ImageDraw.Draw(im)

    # Le filet grave en bordure : c'est lui qui fait la plaque plutot que
    # l'autocollant. Un seul trait, fin, a 3,5 mm du bord.
    d.rectangle([mm(3.5), mm(3.5), L - mm(3.5) - 1, H - mm(3.5) - 1],
                outline=LAITON, width=max(1, mm(0.3)))

    gauche = mm(9)
    droite = L - mm(9)
    utile = droite - gauche

    # 1 · La commune, en petites capitales espacees
    f_ville = fonte(mm(2.0))
    ecrire(d, (gauche, mm(8.4)), "SAINT-LARY-SOULAN", f_ville, LAITON,
           espacement=mm(0.9))

    # 2 · Le nom, sur une ligne, cale sur toute la largeur utile.
    #     « Le Balcon » en Avenir, « d'Aure » en Optima : les deux fontes
    #     du site, dans le meme ordre que sur la plaque A5. Optima dessine
    #     plus grand a taille egale, d'ou le coefficient. Les deux mots
    #     sont poses sur la meme ligne de base (ancre « ls »), sans quoi
    #     les metriques differentes les decaleraient l'un par rapport a
    #     l'autre.
    OPTIMA_PLUS_GRAND = 0.92
    blanc_entre = mm(2.6)
    t1, t2 = "Le Balcon", "d'Aure"
    taille = 200
    while taille > 10:
        l1 = largeur(d, t1, fonte(taille, gras=True))
        l2 = largeur(d, t2, fonte(round(taille * OPTIMA_PLUS_GRAND), serif=True))
        if l1 + blanc_entre + l2 <= utile:
            break
        taille -= 1
    base_nom = mm(24)
    f1 = fonte(taille, gras=True)
    f2 = fonte(round(taille * OPTIMA_PLUS_GRAND), serif=True)
    d.text((gauche, base_nom), t1, font=f1, fill=BLANC, anchor="ls")
    d.text((gauche + largeur(d, t1, f1) + blanc_entre, base_nom), t2,
           font=f2, fill=LAITON_CLAIR, anchor="ls")

    # 3 · Le filet de separation
    d.line([(gauche, mm(27)), (droite, mm(27))], fill=LAITON, width=max(1, mm(0.25)))

    # 4 · Le QR code, sur sa carte blanche. La carte n'est pas une
    #     coquetterie : c'est la zone de silence du QR code, que le fond
    #     sombre de la plaque ne peut pas fournir.
    qr, marge_carte = qr_code(mm(28))
    carte = qr.width + 2 * marge_carte
    y_carte = mm(29.5)
    assert y_carte + carte <= H - mm(3.5), "la carte du QR code deborde du filet"
    d.rounded_rectangle([gauche, y_carte, gauche + carte, y_carte + carte],
                        radius=mm(1.5), fill=BLANC)
    im.paste(qr, (gauche + marge_carte, y_carte + marge_carte))

    # 5 · L'invitation, a droite du QR code.
    #     Les quatre lignes sont empilees d'apres leur hauteur reellement
    #     dessinee, pas a des ordonnees fixes : une police qui rend plus
    #     haut que prevu ferait sinon chevaucher la suivante.
    tx = gauche + carte + mm(6)
    colonne = droite - tx

    lignes = [
        ("À LOUER À LA SEMAINE", mm(2.0), False, True, LAITON, mm(0.5), mm(2.6)),
        ("Flashez", mm(9.0), False, True, BLANC, 0, mm(1.4)),
        ("pour visiter.", mm(8.2), True, False, LAITON_CLAIR, 0, mm(2.6)),
        ("lebalcondaure.fr", mm(4.4), False, True, DOUX, 0, 0),
    ]

    # Chaque ligne est d'abord retrecie si elle deborde de la colonne.
    prepare = []
    for texte, taille, serif, gras, couleur, esp, apres in lignes:
        f = fonte(taille, gras=gras, serif=serif)
        if largeur(d, texte, f, esp) > colonne:
            taille = taille_pour(d, texte, colonne, gras=gras, serif=serif,
                                 espacement=esp)
            f = fonte(taille, gras=gras, serif=serif)
        haut, bas = d.textbbox((0, 0), texte, font=f)[1::2]
        prepare.append((texte, f, couleur, esp, apres, haut, bas - haut))

    total = sum(h for *_, _, h in prepare) + sum(p[4] for p in prepare[:-1])
    y = y_carte + (carte - total) // 2          # centre face au QR code
    for texte, f, couleur, esp, apres, haut, hauteur in prepare:
        ecrire(d, (tx, y - haut), texte, f, couleur, espacement=esp)
        y += hauteur + apres

    pas = marge_carte / QUIET
    cote_mm = qr.width * 25.4 / PPP
    return im, {"qr_mm": cote_mm, "module_mm": pas * 25.4 / PPP,
                "modules": round(qr.width / pas),
                "silence_mm": marge_carte * 25.4 / PPP}


if __name__ == "__main__":
    image, info = etiquette()
    chemin = os.path.join(IMAGES, "etiquette-porte.png")
    image.save(chemin, "PNG", optimize=True, dpi=(PPP, PPP))
    print("  %-24s %d x %d px   %d x %d mm   %d Ko"
          % (os.path.basename(chemin), image.width, image.height,
             LARGEUR_MM, HAUTEUR_MM, os.path.getsize(chemin) // 1024))
    print("  QR code : %.1f mm de cote, %d modules de %.2f mm,"
          " zone de silence %.1f mm"
          % (info["qr_mm"], info["modules"], info["module_mm"],
             info["silence_mm"]))
    # Regle d'usage : un QR code se lit jusqu'a une dizaine de fois son
    # cote. En dessous de 0,25 mm le module ne passe plus a l'impression.
    print("  Lisible jusqu'a environ %d cm. Module %s."
          % (info["qr_mm"], "confortable" if info["module_mm"] >= 0.5
             else "TROP FIN, agrandir"))
