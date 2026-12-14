#!/usr/bin/env python3
"""Regenera feed.xml a partir do feed original do Tiggo Cyber,
adicionando os metadados que o YouTube Music exige.
Roda no GitHub Actions, sem depender de aprovação manual."""
import sys
import urllib.request
import xml.etree.ElementTree as ET

ORIGEM = "https://muse.ai/podcasts/feed/1406752695863140/65aba0fb-cf29-481d-9479-b404534a5700"
CAPA = "https://raw.githubusercontent.com/tig0ss/TiggoCyberPodcast/main/capa.jpg"
DESCRICAO = ("Mini podcast diário de cibersegurança, em português, com as principais "
             "notícias e destaques nacionais e internacionais para gestores de "
             "segurança da informação.")
ITUNES = "http://www.itunes.com/dtds/podcast-1.0.dtd"
PODCAST = "https://podcastindex.org/namespace/1.0"
ATOM = "http://www.w3.org/2005/Atom"
ET.register_namespace("itunes", ITUNES)
ET.register_namespace("podcast", PODCAST)
ET.register_namespace("atom", ATOM)


def q(ns, tag):
    return f"{{{ns}}}{tag}"


def garantir(pai, ns, tag, texto=None, **attrs):
    el = pai.find(q(ns, tag)) if ns else pai.find(tag)
    if el is None:
        el = ET.SubElement(pai, q(ns, tag) if ns else tag)
    if texto is not None:
        el.text = texto
    for k, v in attrs.items():
        el.set(k, v)
    return el


def main():
    req = urllib.request.Request(ORIGEM, headers={"User-Agent": "TiggoCyberFeed/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        dados = r.read()
    raiz = ET.fromstring(dados)
    canal = raiz.find("channel")
    if canal is None:
        sys.exit("feed de origem sem channel")
    itens = canal.findall("item")
    if not itens:
        sys.exit("feed de origem sem episódios; mantendo feed.xml atual")

    garantir(canal, None, "title", "Tiggo Cyber")
    garantir(canal, None, "link", ORIGEM)
    garantir(canal, None, "description", DESCRICAO)
    garantir(canal, None, "language", "pt-BR")
    garantir(canal, ITUNES, "author", "Tiggo")
    garantir(canal, ITUNES, "summary", DESCRICAO)
    garantir(canal, ITUNES, "explicit", "false")
    garantir(canal, ITUNES, "image", href=CAPA)
    img = garantir(canal, None, "image")
    garantir(img, None, "url", CAPA)
    garantir(img, None, "title", "Tiggo Cyber")
    garantir(img, None, "link", ORIGEM)
    garantir(canal, ITUNES, "category", text="Technology")
    dono = garantir(canal, ITUNES, "owner")
    garantir(dono, ITUNES, "name", "Tiggo")
    garantir(canal, PODCAST, "locked", "yes")
    garantir(canal, PODCAST, "guid", "65aba0fb-cf29-481d-9479-b404534a5700")

    for item in itens:
        garantir(item, ITUNES, "image", href=CAPA)
        garantir(item, ITUNES, "explicit", "false")
        garantir(item, ITUNES, "author", "Tiggo")

    ET.indent(raiz, space="  ")
    xml = ET.tostring(raiz, encoding="unicode", xml_declaration=False)
    with open("feed.xml", "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n' + xml + "\n")
    print(f"feed.xml regenerado com {len(itens)} episódios")


if __name__ == "__main__":
    main()
