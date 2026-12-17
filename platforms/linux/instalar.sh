#!/bin/sh
# Instala DOCPDF para tu usuario (sin permisos de administrador): lo añade al menú con su icono.
set -e
if [ "$1" = "--desinstalar" ]; then rm -rf "$HOME/.local/share/docpdf" "$HOME/.local/share/applications/docpdf.desktop" "$HOME/.local/share/applications/DOCPDF.desktop" "$HOME/.local/share/icons/hicolor/256x256/apps/docpdf.png"; echo "DOCPDF desinstalado."; exit 0; fi
DIR="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.local/share/docpdf"
APPS="$HOME/.local/share/applications"
mkdir -p "$DEST" "$APPS" "$HOME/.local/share/icons/hicolor/256x256/apps"
cp "$DIR/DOCPDF" "$DEST/DOCPDF"; chmod +x "$DEST/DOCPDF"
cp "$DIR/docpdf.png" "$DEST/docpdf.png"
cp "$DIR/docpdf.png" "$HOME/.local/share/icons/hicolor/256x256/apps/docpdf.png"
write_desktop() {  # $1 = archivo, $2 = NoDisplay
cat > "$1" <<D
[Desktop Entry]
Type=Application
Name=DOCPDF
GenericName=Editor de PDF
Comment=Editar, anotar y organizar PDF
Exec=$DEST/DOCPDF %f
Icon=$DEST/docpdf.png
Terminal=false
Categories=Office;Viewer;
MimeType=application/pdf;
StartupWMClass=DOCPDF
NoDisplay=$2
D
}
write_desktop "$APPS/docpdf.desktop" false
# copia oculta con el nombre exacto del binario, para que el escritorio asocie la ventana con su icono
write_desktop "$APPS/DOCPDF.desktop" true
update-desktop-database "$APPS" 2>/dev/null || true
gtk-update-icon-cache -q "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
for k in kbuildsycoca6 kbuildsycoca5; do command -v $k >/dev/null 2>&1 && { $k >/dev/null 2>&1 || true; break; }; done
if [ "$1" = "--predeterminado" ]; then xdg-mime default docpdf.desktop application/pdf && echo "DOCPDF es ahora el programa por defecto para PDF."; fi
echo "Instalado. Búscalo como «DOCPDF» en el menú de aplicaciones."
echo "Para usarlo como programa por defecto para PDF: ./instalar.sh --predeterminado"
echo "Para desinstalarlo: ./instalar.sh --desinstalar"
