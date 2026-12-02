#!/bin/zsh
# Rebuild every outfit on the locked base, in dependency order. Usage: build_all.sh path/to/character.blend
# (The .blend must already hold Skeleton, Body, Hair_Current, Beard_Current from the base pipeline.)
set -e
B=$1; D=$(cd "$(dirname "$0")" && pwd)
run(){ blender -b "$B" --factory-startup --python-exit-code 1 -P "$D/$1" 2>&1 | grep -E '^@@|Error' ; }
# casual: sweatpants first (the tee clears them), then tee, socks
run build_pants.py
run build_tee.py
run build_casual.py
# suit: trousers, shoes, shirt (clears trousers), tie (sits on shirt), jacket (clears shirt + tie + trousers)
PANTS_NAME=Outfit_Suit_Trousers OUTFIT=suit PANTS_STYLE=dress PANTS_COLOR=58,62,44 BAGGY=0.25 HEM_Z=0.075 run build_pants.py
run build_shoes.py
TOP_NAME=Outfit_Suit_Shirt OUTFIT=suit TOP_COLOR=178,198,234 SHIRT=1 SLEEVE_X=0.675 LOOSE=0.7 TEE_HEM=1.0 NECK_RX=0.068 NECK_RY=0.065 BAND_H=0.04 LEAF_BACK=0.036 UNDER_OBJ=Outfit_Suit_Trousers SLEEVE_MARGIN=0.03 NECK_MARGIN=0.01 BAND_EASE=0.012 run build_tee.py
KNOT_Z=1.535 TIP_Z=1.03 TIE_COLOR=158,138,200 run build_tie.py
TOP_NAME=Outfit_Suit_Jacket OUTFIT=suit TOP_COLOR=60,64,46 TWEED=0.07 JACKET=1 SLEEVE_X=0.662 LOOSE=1.5 SHOULDER_PAD=0.012 TEE_HEM=0.80 NECK_RX=0.084 NECK_RY=0.08 UNDER_OBJ=Outfit_Suit_Trousers INNER_OBJ=Outfit_Suit_Shirt,Outfit_Suit_Tie INNER_GAP=0.008 SLEEVE_MARGIN=0.03 BAND_EASE=0.03 PANTS_GAP=0.012 V_TOP_Z=1.535 V_TOP_X=0.095 run build_tee.py
