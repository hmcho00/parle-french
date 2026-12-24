// 토크에 나오는 질문, 시작 표현, 참고 단어. 계산은 없고 글만 있다

// 대화마다 질문 두 개: [프랑스어 질문, 한국어 뜻, [시작 표현|뜻, …]]
const TALK = {
  d01: [
    [
      'Tu peux te présenter ?',
      '자기소개를 해 줄래?',
      [
        "Je m'appelle…|제 이름은 …예요",
        "J'habite à…|저는 …에 살아요",
        "J'aime bien…|저는 …를 좋아해요",
      ],
    ],
    [
      'Pourquoi est-ce que tu apprends le français ?',
      '왜 프랑스어를 배워?',
      ["J'apprends le français parce que…|…라서 프랑스어를 배워요", 'Je voudrais…|…하고 싶어요'],
    ],
  ],
  d02: [
    [
      "Comment s'est passée ta semaine ?",
      '이번 주 어떻게 지냈어?',
      ["Cette semaine, j'ai…|이번 주에 …했어", "C'était…|…였어 (어땠는지)"],
    ],
    [
      'Tu croises souvent des gens que tu connais ?',
      '아는 사람을 우연히 자주 마주쳐?',
      ['Oui, souvent, surtout à…|응, 특히 …에서 자주', 'Non, presque jamais.|아니, 거의 없어'],
    ],
  ],
  d03: [
    [
      "Qu'est-ce que tu fais quand tu ne veux pas être dérangé(e) ?",
      '방해받고 싶지 않을 때 어떻게 해?',
      ['Je coupe mon téléphone.|휴대폰을 꺼', 'Je vais…|…에 가'],
    ],
    [
      'Tu aimes recevoir des gens chez toi ?',
      '집에 사람 부르는 거 좋아해?',
      ['Oui, parce que…|응, 왜냐하면…', 'Pas trop, je préfère…|별로, …가 더 좋아'],
    ],
  ],
  d04: [
    [
      "Qu'est-ce que tu commandes d'habitude au café ?",
      '카페에서 보통 뭐 시켜?',
      ["D'habitude, je prends…|보통 …를 시켜", 'Sans sucre / avec du lait|설탕 없이 / 우유 넣어서'],
    ],
    [
      "C'est quoi, ton café préféré ?",
      '제일 좋아하는 카페는 어디야?',
      [
        "C'est un petit café à…|…에 있는 작은 카페야",
        "J'aime cet endroit parce que…|거기가 좋은 이유는…",
      ],
    ],
  ],
  d05: [
    [
      "Qu'est-ce que tu manges le midi ?",
      '점심에 뭐 먹어?',
      ['Le midi, je mange…|점심엔 …를 먹어', 'En général, je mange avec…|보통 …랑 먹어'],
    ],
    [
      "Tu préfères manger seul(e) ou avec quelqu'un ?",
      '혼자 먹는 게 좋아, 누구랑 같이 먹는 게 좋아?',
      ['Je préfère manger…|나는 …먹는 게 좋아', 'Comme ça, je peux…|그러면 …할 수 있어'],
    ],
  ],
  d06: [
    [
      "C'est quoi, ton restaurant préféré ?",
      '제일 좋아하는 식당은 어디야?',
      [
        "Mon restaurant préféré s'appelle…|제일 좋아하는 식당 이름은 …야",
        'On y mange…|거기선 …를 먹어',
      ],
    ],
    [
      'Tu manges souvent au restaurant ?',
      '외식 자주 해?',
      [
        'Je vais au restaurant … fois par mois.|한 달에 …번 외식해',
        "C'est trop cher, alors…|너무 비싸서…",
      ],
    ],
  ],
  d07: [
    [
      'Quel est ton plat préféré ?',
      '제일 좋아하는 음식은 뭐야?',
      [
        "Mon plat préféré, c'est…|제일 좋아하는 음식은 …야",
        "C'est un plat avec…|…가 들어간 음식이야",
      ],
    ],
    [
      "Qu'est-ce que tu n'aimes pas manger ?",
      '못 먹거나 싫어하는 음식은 뭐야?',
      [
        "Je n'aime pas…|…를 안 좋아해",
        "Quand j'étais petit(e), je détestais…|어렸을 때 …를 정말 싫어했어",
      ],
    ],
  ],
  d08: [
    [
      "Tu réserves souvent à l'avance ?",
      '미리 예약하는 편이야?',
      [
        'Oui, je réserve toujours…|응, 항상 …를 예약해',
        'Non, je préfère y aller sans réserver.|아니, 예약 없이 가는 게 좋아',
      ],
    ],
    [
      'Raconte ton dernier repas de fête.',
      '최근에 특별한 날 먹은 식사 이야기를 해 줘.',
      ["C'était pour…|…때문이었어 (무슨 날)", 'On était … personnes.|…명이었어'],
    ],
  ],
  d09: [
    [
      "Qu'est-ce que tu fais ce week-end ?",
      '이번 주말에 뭐 해?',
      ['Ce week-end, je vais…|이번 주말에 …할 거야', "S'il fait beau, …|날씨가 좋으면…"],
    ],
    [
      "C'est quoi, ton week-end idéal ?",
      '너한테 완벽한 주말은 어떤 거야?',
      ['Le matin, je…|아침엔 …해', 'Et le soir, je…|저녁엔 …해'],
    ],
  ],
  d10: [
    [
      'Quel jour de la semaine est le plus chargé pour toi ?',
      '일주일 중 언제가 제일 바빠?',
      [
        "Le jour le plus chargé, c'est…|제일 바쁜 날은 …이야",
        "parce que j'ai…|왜냐하면 …가 있어서",
      ],
    ],
    [
      'Comment est-ce que tu organises ton temps ?',
      '시간 관리는 어떻게 해?',
      ['Je note tout dans…|…에 다 적어', 'Je commence toujours par…|항상 …부터 시작해'],
    ],
  ],
  d11: [
    [
      'Quel est le dernier film que tu as vu ?',
      '최근에 본 영화는 뭐야?',
      ["J'ai vu…|…를 봤어", "C'est l'histoire de…|…의 이야기야"],
    ],
    [
      'Tu préfères le cinéma ou les films à la maison ?',
      '영화관이 좋아, 집에서 보는 게 좋아?',
      ['Je préfère … parce que…|…가 더 좋아, 왜냐하면…'],
    ],
  ],
  d12: [
    [
      'Quel est ton endroit préféré dans ta ville ? Comment on y va ?',
      '네가 사는 도시에서 제일 좋아하는 곳은 어디야? 어떻게 가?',
      [
        'On peut y aller en métro / à pied.|지하철로 / 걸어서 갈 수 있어',
        "C'est à côté de…|… 옆이야",
      ],
    ],
    [
      'Tu te perds facilement ?',
      '길을 잘 잃어버리는 편이야?',
      [
        'Oui, une fois, je me suis perdu(e) à…|응, 한번은 …에서 길을 잃었어',
        "Non, j'ai un bon sens de l'orientation.|아니, 방향 감각이 좋아",
      ],
    ],
  ],
  d13: [
    [
      'Comment est-ce que tu te déplaces au quotidien ?',
      '평소에 뭐 타고 다녀?',
      ['Je prends…|…를 타', 'Ça me prend … minutes.|…분 걸려'],
    ],
    [
      "Qu'est-ce qu'il y a près de chez toi ?",
      '집 근처에 뭐가 있어?',
      [
        'Près de chez moi, il y a…|우리 집 근처엔 …가 있어',
        "C'est à … minutes à pied.|걸어서 …분이야",
      ],
    ],
  ],
  d14: [
    [
      'Raconte ton dernier voyage.',
      '마지막으로 간 여행 이야기를 해 줘.',
      ['Je suis allé(e) à…|…에 갔어', "J'y suis resté(e) … jours.|…일 있었어"],
    ],
    [
      "Qu'est-ce qui est important pour toi dans un hôtel ?",
      '호텔에서 뭐가 중요해?',
      ["Pour moi, le plus important, c'est…|나한테 제일 중요한 건 …야"],
    ],
  ],
  d15: [
    [
      'Tu as déjà eu un problème pendant un voyage ?',
      '여행하다가 문제가 생긴 적 있어?',
      ['Une fois, mon train / mon avion…|한번은 기차가 / 비행기가…', 'Finalement, …|결국엔…'],
    ],
    [
      'Où est-ce que tu veux aller ensuite ?',
      '다음엔 어디 가고 싶어?',
      ["J'aimerais aller à…|…에 가고 싶어", 'pour voir…|…를 보러'],
    ],
  ],
  d16: [
    [
      'Où est-ce que tu fais tes courses ?',
      '장은 어디서 봐?',
      ['Je fais mes courses au…|…에서 장을 봐', "J'achète toujours…|항상 …를 사"],
    ],
    [
      'Quels fruits et légumes est-ce que tu aimes ?',
      '어떤 과일이랑 채소를 좋아해?',
      ["J'adore…|…를 정말 좋아해", 'En été, je mange beaucoup de…|여름엔 …를 많이 먹어'],
    ],
  ],
  d17: [
    [
      'Tu achètes plutôt en ligne ou en magasin ?',
      '온라인으로 사는 편이야, 매장에서 사는 편이야?',
      ["J'achète plutôt…|나는 주로 …사", "C'est plus pratique / moins cher.|더 편해 / 더 싸"],
    ],
    [
      "Qu'est-ce que tu as acheté récemment ?",
      '최근에 뭐 샀어?',
      ["J'ai acheté…|…를 샀어", "Ça m'a coûté … euros.|…유로 들었어"],
    ],
  ],
  d18: [
    [
      'Pour quoi est-ce que tu aimes dépenser ton argent ?',
      '어디에 돈 쓰는 걸 좋아해?',
      [
        "J'aime dépenser pour…|…에 돈 쓰는 걸 좋아해",
        'Par contre, je fais attention à…|반면에 …에는 아껴',
      ],
    ],
    [
      'Tu as déjà raté quelque chose que tu voulais acheter ?',
      '사고 싶었는데 놓친 물건 있어?',
      ['Je voulais acheter…|…를 사고 싶었어', "mais il n'y en avait plus.|근데 다 팔렸어"],
    ],
  ],
  d19: [
    [
      "Comment est-ce que tu t'habilles d'habitude ?",
      '평소에 옷을 어떻게 입어?',
      ["D'habitude, je porte…|보통 …를 입어", 'Je préfère les vêtements…|…한 옷이 더 좋아'],
    ],
    [
      'Quel est ton vêtement préféré ?',
      '제일 좋아하는 옷은 뭐야?',
      ["C'est…|…야", "Je l'ai depuis…|…부터 갖고 있었어"],
    ],
  ],
  d20: [
    [
      'Tu as déjà reçu le mauvais colis ?',
      '택배가 잘못 온 적 있어?',
      ["J'avais commandé…|…를 주문했었어", "mais j'ai reçu…|근데 …를 받았어"],
    ],
    [
      "Qu'est-ce que tu fais quand il y a une erreur ?",
      '뭔가 잘못됐을 때 어떻게 해?',
      ["J'appelle…|…에 전화해", "J'écris un message à…|…에 메시지를 보내"],
    ],
  ],
  d21: [
    [
      'Tu préfères appeler ou envoyer des messages ?',
      '전화가 좋아, 문자가 좋아?',
      ['Je préfère…|…가 더 좋아', 'Au téléphone, je…|전화할 때 나는…'],
    ],
    [
      'Qui est-ce que tu appelles le plus souvent ?',
      '누구한테 제일 자주 전화해?',
      ["J'appelle souvent…|…한테 자주 전화해", 'On parle de…|우리는 …에 대해 이야기해'],
    ],
  ],
  d22: [
    [
      'Tu prêtes facilement tes affaires ?',
      '물건을 잘 빌려주는 편이야?',
      ['Oui, sauf…|응, …만 빼고', 'Ça dépend de la personne.|사람에 따라 달라'],
    ],
    [
      'Comment sont tes voisins ?',
      '이웃들은 어때?',
      ['Mes voisins sont…|내 이웃들은 …해', 'On se dit bonjour, mais…|인사는 하는데…'],
    ],
  ],
  d23: [
    [
      "Qu'est-ce que tu fais dans la vie ?",
      '무슨 일을 해?',
      ['Je travaille dans…|… 분야에서 일해', "Je m'occupe de…|…를 맡고 있어"],
    ],
    [
      "Parler au téléphone en français, c'est difficile pour toi ?",
      '프랑스어로 전화하는 거 어려워?',
      ["Le plus difficile, c'est…|제일 어려운 건 …야", 'Alors je dis : …|그래서 이렇게 말해: …'],
    ],
  ],
  d24: [
    [
      'Tu as déjà déménagé ? Raconte.',
      '이사한 적 있어? 이야기해 줘.',
      ["J'ai déménagé en…|…년에 이사했어", "Avant, j'habitais à…|전엔 …에 살았어"],
    ],
    [
      "À qui est-ce que tu demandes de l'aide ?",
      '도움이 필요하면 누구한테 부탁해?',
      ['Je demande à…|…한테 부탁해', 'parce que je peux compter sur…|왜냐하면 …를 믿을 수 있어서'],
    ],
  ],
  d25: [
    [
      "Qu'est-ce que tu fais pour rester en forme ?",
      '건강을 위해 뭘 해?',
      ["J'essaie de…|…하려고 해", 'Je dors … heures par nuit.|하루 …시간 자'],
    ],
    [
      "Qu'est-ce que tu fais quand tu as un rhume ?",
      '감기 걸리면 어떻게 해?',
      ['Je bois…|…를 마셔', 'Je reste…|…에 있어'],
    ],
  ],
  d26: [
    [
      "Qu'est-ce que tu aimes dans ton travail ou tes études ?",
      '일이나 공부에서 좋은 점은 뭐야?',
      ["Ce que j'aime, c'est…|내가 좋아하는 건 …야", 'Par contre, …|반면에…'],
    ],
    [
      'Comment est-ce que tu te reposes le soir ?',
      '저녁에 어떻게 쉬어?',
      ['Le soir, je…|저녁엔 …해', 'Ça me détend.|그러면 긴장이 풀려'],
    ],
  ],
  d27: [
    [
      "Qu'est-ce qui te met de bonne humeur ?",
      '뭘 하면 기분이 좋아져?',
      [
        "Ce qui me met de bonne humeur, c'est…|기분 좋게 해 주는 건 …야",
        "Quand j'écoute / je vois…|…를 듣거나 볼 때",
      ],
    ],
    [
      "Qu'est-ce que tu dis à un ami qui ne va pas bien ?",
      '기분 안 좋은 친구한테 뭐라고 해?',
      ['Je lui dis : …|이렇게 말해: …', 'Je lui propose de…|…하자고 해'],
    ],
  ],
  d28: [
    [
      'À qui est-ce que tu parles quand ça ne va pas ?',
      '힘들 때 누구한테 이야기해?',
      ["J'en parle à…|…한테 이야기해", 'Parfois, je préfère…|가끔은 …하는 게 나아'],
    ],
    [
      'Quelle petite habitude te rend plus heureux(se) ?',
      '널 더 행복하게 하는 작은 습관은 뭐야?',
      ['Tous les matins, je…|매일 아침 …해', 'Ça me fait du bien.|그러면 기분이 좋아져'],
    ],
  ],
  d29: [
    [
      "Qu'est-ce que tu perds souvent ?",
      '뭘 자주 잃어버려?',
      ['Je perds souvent…|…를 자주 잃어버려', "Je l'ai retrouvé(e) dans…|…에서 찾았어"],
    ],
    [
      'Tu es plutôt ordonné(e) ou désordonné(e) ?',
      '정리를 잘하는 편이야, 어지르는 편이야?',
      ['Je suis plutôt…|나는 …한 편이야', 'Sur mon bureau, il y a…|내 책상 위엔 …가 있어'],
    ],
  ],
  d30: [
    [
      'Comment se passe ton matin avant de sortir ?',
      '나가기 전 아침은 어떻게 보내?',
      ['Je me lève à…|…시에 일어나', 'Ensuite, je…|그다음에 …해'],
    ],
    [
      "Tu es toujours à l'heure ou souvent en retard ?",
      '시간을 잘 지켜, 자주 늦어?',
      ['En général, je suis…|보통 나는 …야', 'Une fois, je suis arrivé(e)…|한번은 …에 도착했어'],
    ],
  ],
};

// 참고 단어(새로 쓴 것)
const WORDS = {
  d01: [
    ['coréen(ne)', '한국 사람'],
    ['étudiant(e)', '학생'],
    ['le travail', '일'],
    ['la musique', '음악'],
    ['voyager', '여행하다'],
    ['depuis deux ans', '2년 전부터'],
    ['pour le plaisir', '재미로'],
    ['la culture', '문화'],
  ],
  d02: [
    ['chargé(e)', '바쁜'],
    ['tranquille', '한가한, 조용한'],
    ['fatigant(e)', '피곤한'],
    ['voir des amis', '친구를 만나다'],
    ['par hasard', '우연히'],
    ['dans le métro', '지하철에서'],
    ['au supermarché', '슈퍼에서'],
    ['rien de spécial', '별일 없음'],
  ],
  d03: [
    ['se reposer', '쉬다'],
    ['fermer la porte', '문을 닫다'],
    ['une bibliothèque', '도서관'],
    ['le bruit', '소음'],
    ['au calme', '조용한 곳에서'],
    ['inviter', '초대하다'],
    ['ranger', '정리하다'],
    ['prévenir', '미리 알리다'],
  ],
  d04: [
    ['un café allongé', '연한 커피'],
    ['un crème', '우유 넣은 커피'],
    ['un thé', '차'],
    ['un chocolat chaud', '핫초코'],
    ['un croissant', '크루아상'],
    ['en terrasse', '야외 자리에서'],
    ["l'ambiance", '분위기'],
    ['pas loin', '멀지 않은'],
  ],
  d05: [
    ['une salade', '샐러드'],
    ['un sandwich', '샌드위치'],
    ['du riz', '밥'],
    ['des restes', '남은 음식'],
    ['un(e) collègue', '동료'],
    ['rapide', '빠른'],
    ['discuter', '이야기 나누다'],
    ['au bureau', '사무실에서'],
  ],
  d06: [
    ['coréen', '한국식의'],
    ['italien', '이탈리아식의'],
    ['le service', '서비스'],
    ['bon marché', '싼'],
    ['copieux', '양이 푸짐한'],
    ["l'addition", '계산서'],
    ['réserver', '예약하다'],
    ['cuisiner', '요리하다'],
  ],
  d07: [
    ['le poulet', '닭고기'],
    ['le bœuf', '소고기'],
    ['le poisson', '생선'],
    ['les fruits de mer', '해산물'],
    ['épicé', '매운'],
    ['sucré', '단'],
    ['salé', '짠'],
    ['le fromage', '치즈'],
  ],
  d08: [
    ['un anniversaire', '생일'],
    ['Noël', '크리스마스'],
    ['complet', '자리가 다 찬'],
    ['en famille', '가족끼리'],
    ['un gâteau', '케이크'],
    ['à la dernière minute', '막판에'],
    ['par téléphone', '전화로'],
    ['en ligne', '온라인으로'],
  ],
  d09: [
    ['faire la grasse matinée', '늦잠 자다'],
    ['se promener', '산책하다'],
    ['un musée', '박물관'],
    ['faire du sport', '운동하다'],
    ['rester à la maison', '집에 있다'],
    ['sortir', '나가다'],
    ['un pique-nique', '소풍'],
    ['se détendre', '쉬다'],
  ],
  d10: [
    ['lundi', '월요일'],
    ['une réunion', '회의'],
    ['un rendez-vous', '약속'],
    ['un agenda', '일정 수첩'],
    ['libre', '시간이 비는'],
    ['reporter', '미루다'],
    ["à l'avance", '미리'],
    ['le plus urgent', '가장 급한 것'],
  ],
  d11: [
    ['une comédie', '코미디'],
    ["un film d'horreur", '공포 영화'],
    ['un acteur, une actrice', '배우'],
    ['drôle', '웃긴'],
    ['ennuyeux', '지루한'],
    ['émouvant', '감동적인'],
    ['en version originale', '원어로'],
    ['le grand écran', '큰 화면'],
  ],
  d12: [
    ['tout droit', '쭉'],
    ['à droite', '오른쪽으로'],
    ['à gauche', '왼쪽으로'],
    ['un parc', '공원'],
    ['le quartier', '동네'],
    ['au bord de', '…가에'],
    ['un plan', '지도'],
    ['demander son chemin', '길을 묻다'],
  ],
  d13: [
    ['le métro', '지하철'],
    ['le bus', '버스'],
    ['le vélo', '자전거'],
    ['à pied', '걸어서'],
    ['une boulangerie', '빵집'],
    ['une pharmacie', '약국'],
    ['une station', '역'],
    ['tout près', '아주 가까이'],
  ],
  d14: [
    ['propre', '깨끗한'],
    ['le petit-déjeuner', '아침 식사'],
    ['la vue', '전망'],
    ['bien situé', '위치가 좋은'],
    ['la mer', '바다'],
    ['la montagne', '산'],
    ['visiter', '구경하다'],
    ['le prix', '가격'],
  ],
  d15: [
    ['en retard', '늦은'],
    ['annulé', '취소된'],
    ['la grève', '파업'],
    ['perdre sa valise', '여행 가방을 잃다'],
    ['attendre', '기다리다'],
    ["l'aéroport", '공항'],
    ['un paysage', '풍경'],
    ['goûter la cuisine', '음식을 맛보다'],
  ],
  d16: [
    ['le marché', '시장'],
    ['le supermarché', '슈퍼'],
    ['une fraise', '딸기'],
    ['une pomme', '사과'],
    ['une tomate', '토마토'],
    ['frais', '신선한'],
    ['de saison', '제철의'],
    ['un kilo de', '…1킬로'],
  ],
  d17: [
    ['livré à domicile', '집으로 배달되는'],
    ['essayer', '입어 보다, 해 보다'],
    ['comparer les prix', '가격을 비교하다'],
    ['en solde', '세일 중인'],
    ['un cadeau', '선물'],
    ['rembourser', '환불하다'],
    ['cher', '비싼'],
    ['utile', '쓸모 있는'],
  ],
  d18: [
    ['les voyages', '여행'],
    ['les livres', '책'],
    ['les restaurants', '외식'],
    ['faire des économies', '저축하다'],
    ['épuisé', '품절된'],
    ['une promotion', '할인 행사'],
    ['trop tard', '너무 늦게'],
    ['dommage', '아쉽다'],
  ],
  d19: [
    ['un jean', '청바지'],
    ['une chemise', '셔츠'],
    ['un pull', '스웨터'],
    ['des baskets', '운동화'],
    ['confortable', '편한'],
    ['élégant', '우아한'],
    ['large', '품이 넓은'],
    ['noir', '검은'],
  ],
  d20: [
    ['un colis', '택배'],
    ['le livreur', '배달원'],
    ['abîmé', '망가진'],
    ['échanger', '교환하다'],
    ['renvoyer', '돌려보내다'],
    ['le service client', '고객 센터'],
    ['un remboursement', '환불'],
    ['patient(e)', '참을성 있는'],
  ],
  d21: [
    ['un message vocal', '음성 메시지'],
    ['rappeler', '다시 전화하다'],
    ['ma mère', '엄마'],
    ['mon meilleur ami', '제일 친한 친구'],
    ['pendant des heures', '몇 시간씩'],
    ['timide', '수줍은'],
    ['plus rapide', '더 빠른'],
    ['répondre', '답하다'],
  ],
  d22: [
    ['prêter', '빌려주다'],
    ['emprunter', '빌리다'],
    ['rendre', '돌려주다'],
    ['faire attention', '조심하다'],
    ['gentil(le)', '친절한'],
    ['bruyant(e)', '시끄러운'],
    ['un service', '부탁, 도움'],
    ["l'escalier", '계단'],
  ],
  d23: [
    ['la santé', '의료'],
    ["l'informatique", 'IT'],
    ['le commerce', '상업'],
    ["l'enseignement", '교육'],
    ['en télétravail', '재택으로'],
    ['Vous pouvez répéter ?', '다시 말씀해 주시겠어요?'],
    ['plus lentement', '더 천천히'],
    ['comprendre', '이해하다'],
  ],
  d24: [
    ['un carton', '상자'],
    ['un appartement', '아파트'],
    ['le loyer', '월세'],
    ['un camion', '트럭'],
    ['lourd', '무거운'],
    ['un coup de main', '도움의 손길'],
    ['ma famille', '가족'],
    ['la confiance', '믿음'],
  ],
  d25: [
    ['marcher', '걷다'],
    ['bien manger', '잘 먹다'],
    ['bien dormir', '잘 자다'],
    ['la gorge', '목'],
    ['la fièvre', '열'],
    ['un médicament', '약'],
    ['au lit', '침대에'],
    ['consulter un médecin', '진찰받다'],
  ],
  d26: [
    ["l'équipe", '팀'],
    ["l'ambiance", '분위기'],
    ['le stress', '스트레스'],
    ['les horaires', '근무 시간'],
    ['apprendre', '배우다'],
    ['prendre un bain', '목욕하다'],
    ['regarder une série', '드라마를 보다'],
    ['se coucher tôt', '일찍 자다'],
  ],
  d27: [
    ['une chanson', '노래'],
    ['le soleil', '햇빛'],
    ['un bon repas', '맛있는 식사'],
    ['rire', '웃다'],
    ['Ça va aller.', '괜찮아질 거야.'],
    ['Je suis là.', '내가 있잖아.'],
    ['écouter', '들어 주다'],
    ["prendre l'air", '바람 쐬다'],
  ],
  d28: [
    ['se confier', '속마음을 털어놓다'],
    ['garder pour soi', '혼자 간직하다'],
    ['pleurer', '울다'],
    ['écrire', '쓰다'],
    ['un journal', '일기'],
    ['méditer', '명상하다'],
    ['respirer', '숨 쉬다'],
    ['une promenade', '산책'],
  ],
  d29: [
    ['mes clés', '내 열쇠'],
    ['mon portefeuille', '내 지갑'],
    ['un parapluie', '우산'],
    ['sous le canapé', '소파 밑에'],
    ['chercher partout', '여기저기 찾다'],
    ['jeter', '버리다'],
    ['ranger', '정리하다'],
    ['le bazar', '난장판'],
  ],
  d30: [
    ['se réveiller', '깨다'],
    ['se laver', '씻다'],
    ["s'habiller", '옷 입다'],
    ['prendre un café', '커피 마시다'],
    ['se dépêcher', '서두르다'],
    ['le réveil', '알람'],
    ["à l'heure", '제시간에'],
    ['rater le bus', '버스를 놓치다'],
  ],
};
