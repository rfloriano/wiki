"""Carrega o script das declarações de associação só nas páginas de pedido e de verificação."""

PAGINAS_DECLARACOES = {"associados/declaracao", "declaracoes/verificar"}


def script_das_declaracoes(app, pagename, templatename, context, doctree):
    if pagename in PAGINAS_DECLARACOES:
        app.add_js_file("js/declaracoes.js", defer="defer")


def setup(app):
    app.connect("html-page-context", script_das_declaracoes)
