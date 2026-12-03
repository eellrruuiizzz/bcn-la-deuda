#!/usr/bin/env bash
# Descarga datos de OpenStreetMap (API 0.6) por teselas para una zona.
# Uso: tools/fetch-osm.sh LAT_MIN LON_MIN LAT_MAX LON_MAX STEP OUTDIR
set -u
LAT0=$1; LON0=$2; LAT1=$3; LON1=$4; STEP=$5; OUT=$6
mkdir -p "$OUT"
fetch() { # minlon minlat maxlon maxlat depth
  local f="$OUT/$1_$2_$3_$4.osm"
  [ -s "$f" ] && return 0
  for try in 1 2 3; do
    code=$(curl -s -m 120 -A "bcn-la-deuda-mapbuilder/0.1" -o "$f.tmp" -w '%{http_code}' \
      "https://api.openstreetmap.org/api/0.6/map?bbox=$1,$2,$3,$4")
    if [ "$code" = 200 ]; then mv "$f.tmp" "$f"; echo "ok $f"; return 0; fi
    if [ "$code" = 400 ] || [ "$code" = 509 ]; then
      rm -f "$f.tmp"
      if [ "$5" -lt 3 ]; then
        local mx my; mx=$(echo "($1+$3)/2" | bc -l); my=$(echo "($2+$4)/2" | bc -l)
        mx=$(printf '%.5f' "$mx"); my=$(printf '%.5f' "$my")
        local d=$(( $5 + 1 ))
        fetch $1 $2 $mx $my $d; fetch $mx $2 $3 $my $d; fetch $1 $my $mx $4 $d; fetch $mx $my $3 $4 $d
        return 0
      fi
    fi
    echo "retry $code $f"; sleep $((try*3))
  done
  echo "FAIL $f"
}
lat=$LAT0
while (( $(echo "$lat < $LAT1" | bc -l) )); do
  lon=$LON0
  nlat=$(printf '%.4f' "$(echo "$lat+$STEP" | bc -l)")
  while (( $(echo "$lon < $LON1" | bc -l) )); do
    nlon=$(printf '%.4f' "$(echo "$lon+$STEP" | bc -l)")
    fetch "$lon" "$lat" "$nlon" "$nlat" 0
    sleep 0.5
    lon=$nlon
  done
  lat=$nlat
done
