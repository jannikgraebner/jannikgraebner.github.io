#!/usr/bin/env bash
# puts a cover page (a LaTeX file, e.g. the publisher's accepted-manuscript statement) before a paper's PDF,
# keeping the paper's links and bookmarks; images are copied without loss (JPEGs as they are, others re-packed
# losslessly), fonts are embedded again. needs pdflatex and Ghostscript (gs)
#
#   bash scripts/papers/add-cover.sh scripts/papers/<key>-cover.tex <paper.pdf> public/papers/<key>.pdf
set -euo pipefail
cover_tex=$1
paper=$2
out=$3
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
pdflatex -interaction=nonstopmode -halt-on-error -output-directory "$work" "$cover_tex" > /dev/null
gs -q -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.7 -dPDFSETTINGS=/default \
  -dPassThroughJPEGImages=true -dPassThroughJPXImages=true \
  -dAutoFilterColorImages=false -dAutoFilterGrayImages=false \
  -dColorImageFilter=/FlateEncode -dGrayImageFilter=/FlateEncode \
  -dDownsampleColorImages=false -dDownsampleGrayImages=false -dDownsampleMonoImages=false \
  -dAutoRotatePages=/None \
  -sOutputFile="$out" "$work/$(basename "${cover_tex%.tex}").pdf" "$paper"
echo "add-cover: wrote $out"
