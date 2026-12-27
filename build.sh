#!/bin/bash
cd "$(dirname "$0")"
{
 cat src/head.html
 echo '<script>'
 echo '(function(){"use strict";'
 echo 'if(!window.THREE){var l=document.getElementById("loading");l.textContent="Could not load the 3D engine. Check your internet connection and reload.";return;}'
 cat src/00_post.js src/00b_omd.js src/01_data.js src/02_gfx.js src/03_audio.js src/04_space.js src/04b_systems.js src/05_spacelogic.js src/06_planet.js src/06b_build.js src/06c_sync.js src/06d_find.js src/07_combat.js src/07b_ultra.js src/07c_crew.js src/07d_animals.js src/07e_tutorial.js src/07f_diff.js src/07g_shop.js src/07h_pets.js src/07j_kart.js src/07k_party.js src/07l_cars.js src/07m_outfits.js src/08_ui.js src/08b_inventory.js src/09_net.js src/09b_chat.js src/09c_touch.js src/10_main.js
 echo '})();'
 echo '</script>'
} > index.html
wc -c index.html
