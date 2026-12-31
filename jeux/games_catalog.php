<?php
// ============================================================
//  CATALOGUE DES MINI-JEUX — SOURCE UNIQUE
//
//  Ce fichier ne fait que RENVOYER la liste. Il n'inclut rien, ne démarre
//  aucune session, ne touche à aucune configuration : c'est ce qui permet au
//  cron de reset hebdomadaire de le lire sans traîner derrière lui l'auth
//  Discord et un session_start() dont il n'a aucun besoin.
//
//  Le catalogue a existé en cinq exemplaires dans le site, et chaque copie
//  oubliée donnait une panne silencieuse différente (champion de la semaine
//  jamais annoncé, record absent d'une tuile, identifiant brut dans Mon
//  Compte). Il n'y en a plus qu'un : celui-ci. NE PAS LE RECOPIER.
//
//  L'ORDRE compte : c'est celui de l'annonce hebdomadaire et de l'action
//  `games`. Un nouveau jeu se met à la fin, comme sa tuile dans le hub.
// ============================================================

return [
    // Dernier Rempart : défense sans fin. Plancher initial uniquement ;
    // score_ceiling() suit ensuite le record communautaire (facteur partagé).
    'orni_flap' => [
        'name'      => 'Ornithopter Flap',
        'max_score' => 9999,
        'cooldown'  => 2,
    ],
    // Spice Runner, version 3D (2026-12-28) : a pris la place ET le nom de l'ancien, comme Worm Rider.
    // Identifiants distincts, scores non comparables : NE PAS les fusionner.
    // Le robot du banc d'essai atteint ~370 000 en 20 min ; plancher large, puis score_ceiling() suit le record.
    'spice_runner_3d' => [
        'name'      => 'Spice Runner',
        'max_score' => 1000000,
        'cooldown'  => 3,
    ],
    // Version classique (2D). Doit rester au catalogue tant qu'on garde ses records.
    'spice_runner' => [
        'name'      => 'Spice Runner classique',
        'max_score' => 99999,
        'cooldown'  => 3,
    ],
    'sandstorm_memory' => [
        'name'      => 'Sandstorm Memory',
        'max_score' => 50000,
        'cooldown'  => 2,
    ],
    // Worm Rider, version 3D (2026-12-27) : a pris la place ET le nom de l'ancien, qui reste
    // jouable sous « Worm Rider classique ». Identifiants distincts, volontairement : les règles
    // diffèrent, les scores ne sont pas comparables. NE PAS les fusionner.
    // Le meilleur robot du banc d'essai atteint ~340 000 ; plancher à × 3, puis score_ceiling() suit le record.
    'worm_rider_3d' => [
        'name'      => 'Worm Rider',
        'max_score' => 1000000,
        'cooldown'  => 3,
        // Version du semis du parcours. Présente = le jeu garde des fantômes (défis).
        // À augmenter en même temps que PARCOURS dans la page : les anciens fantômes sont alors ignorés.
        'parcours'  => 1,
    ],
    // Course de la semaine (2026-12-30) : même jeu, mais UN parcours commun à toute la guilde, qui
    // change le mardi 05:00 UTC. `hebdo` = classement de la semaine seulement : ni Hall of Fame,
    // ni notification de record, mais sa propre annonce le mardi (comparer deux parcours différents n'aurait pas de sens).
    // Plafond plus haut que la course libre : le parcours s'apprend par cœur.
    'worm_rider_3d_semaine' => [
        'name'      => 'Worm Rider, course de la semaine',
        'max_score' => 3000000,
        'cooldown'  => 3,
        'parcours'  => 1,
        'hebdo'     => true,
        'page'      => 'worm_rider_3d.html?semaine', // lien de son annonce Discord
    ],
    // Version classique (2D). Doit rester au catalogue tant qu'on garde ses records :
    // l'en retirer les ferait disparaître des annonces du mardi.
    // Le score n'a PAS de borne : points de distance = (vitesse/8) × multiplicateur,
    // et le multiplicateur monte de +5 % par épice SANS PLAFOND (`spiceMultiplier()`),
    // dans un jeu sans fin. Repères à 60 im/s, vitesse max : sans épice ≈ 52 pts/s ;
    // avec 40 épices (×3) ≈ 157 pts/s, soit ≈ 142 000 en un quart d'heure de course.
    // C'est exactement ce qui est arrivé le 2026-09-08 : un score RÉEL de 142 640 est
    // passé au-dessus de l'ancien plafond de 99 999 et a été rejeté en silence — ni
    // classement, ni annonce Discord, alors que le jeu affichait fièrement le record
    // (il vient du localStorage, écrit AVANT l'appel serveur).
    // 300 000 = environ deux fois la meilleure course humaine connue. Ne pas serrer.
    'worm_rider' => [
        'name'      => 'Worm Rider classique',
        'max_score' => 300000,
        'cooldown'  => 3,
    ],
    'muaddib_rescue' => [
        'name'      => "Muad'Dib Rescue",
        'max_score' => 50000,
        'cooldown'  => 2,
    ],
    // Dernier arrivé, placé en dernier : l'ordre de GAMES est celui de l'annonce
    // hebdomadaire et de l'action `games`, et il doit suivre l'ordre des tuiles du hub.
    'dernier_rempart' => [
        'name'      => 'Dernier Rempart',
        'max_score' => 300000,
        'cooldown'  => 2,
    ],
    // Brise-Glace (2026-12-04) : casse-briques sans fin, le glacier descend jusqu'à la défaite.
    // Plancher calé sur le banc d'essai (jeux/tests/brise_glace.test.cjs) : depuis que la roche
    // s'éboule au lieu de faire perdre (2026-12-05), le meilleur joueur simulé atteint ~90 000 ;
    // 300 000 garde la marge × 3, et score_ceiling() suit ensuite le record réel (× 3). Ne pas serrer.
    'brise_glace' => [
        'name'      => 'Brise-Glace',
        'max_score' => 300000,
        'cooldown'  => 2,
    ],
];
