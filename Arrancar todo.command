#!/bin/bash
# Arranca Brassia en Docker, la abre en el navegador y sigue con una conversación de Claude Code
cd "$(dirname "$0")" || exit 1
if bash "./Abrir Brassia.command" todo; then exec bash "./Seguir en Claude Code.command"; fi
read -r -p "Pulsa Intro para cerrar. "
