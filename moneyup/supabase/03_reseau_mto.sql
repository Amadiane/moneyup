-- =========================================================
-- MONEYUP – Ajout du réseau MTO (7 pays)
-- À exécuter UNE FOIS dans Supabase : SQL Editor > New query > coller > Run
-- (après schema.sql et 02_codes_promo.sql)
--
-- Ajoute aux tarifs existants :
--   - la liste des réseaux (MoneyUp, MTO) avec le WhatsApp MTO
--   - les 7 pays MTO : Mali, Burkina Faso, Côte d'Ivoire, Sénégal,
--     Niger, Bénin, Guinée-Bissau
-- Les pays MoneyUp et leurs tarifs NE SONT PAS modifiés.
-- Sans risque si on le relance : un pays déjà présent n'est pas ajouté deux fois.
-- =========================================================

update public.configuration
set donnees = jsonb_set(
  jsonb_set(
    donnees,
    '{reseaux}',
    coalesce(donnees->'reseaux', $reseaux$
[
  {
    "id": "moneyup",
    "nom": "MoneyUp",
    "logo": "/logo-moneyup.jpg",
    "whatsapp": null
  },
  {
    "id": "mto",
    "nom": "MTO",
    "logo": "/logo-mto.png",
    "whatsapp": "212669848930",
    "logoTexte": true
  }
]
$reseaux$::jsonb)
  ),
  '{pays}',
  (donnees->'pays') || coalesce((
    select jsonb_agg(nouveau order by ordre)
    from jsonb_array_elements($pays$
[
  {
    "id": "mali",
    "nom": "Mali",
    "drapeau": "🇲🇱",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": [
              {
                "id": "operateur",
                "libelle": "Frais Orange Money",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1,
                "base": "envoye",
                "moyens": [
                  "orange"
                ]
              }
            ]
          }
        ]
      }
    }
  },
  {
    "id": "burkina",
    "nom": "Burkina Faso",
    "drapeau": "🇧🇫",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  },
  {
    "id": "cotedivoire",
    "nom": "Côte d'Ivoire",
    "drapeau": "🇨🇮",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  },
  {
    "id": "senegal",
    "nom": "Sénégal",
    "drapeau": "🇸🇳",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  },
  {
    "id": "niger",
    "nom": "Niger",
    "drapeau": "🇳🇪",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  },
  {
    "id": "benin",
    "nom": "Bénin",
    "drapeau": "🇧🇯",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  },
  {
    "id": "guineebissau",
    "nom": "Guinée-Bissau",
    "drapeau": "🇬🇼",
    "devise": "XOF",
    "reseau": "mto",
    "actif": true,
    "corridors": {
      "depuisMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "montantMinimum": {
          "valeur": 5000,
          "devise": "XOF"
        },
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 60
            },
            "frais": [
              {
                "id": "service",
                "libelle": "Frais de service MTO",
                "categorie": "service",
                "type": "bareme",
                "bareme": [
                  {
                    "jusqua": 15000,
                    "frais": 5,
                    "pourcentage": true
                  },
                  {
                    "jusqua": 50000,
                    "frais": 20
                  },
                  {
                    "jusqua": 100000,
                    "frais": 40
                  },
                  {
                    "jusqua": 200000,
                    "frais": 50
                  },
                  {
                    "jusqua": 300000,
                    "frais": 70
                  },
                  {
                    "jusqua": 700000,
                    "frais": 100
                  },
                  {
                    "jusqua": null,
                    "frais": 150
                  }
                ],
                "seuilsEn": "recu",
                "base": "envoye"
              },
              {
                "id": "operateur",
                "libelle": "Frais opérateur {moyen}",
                "categorie": "operateur",
                "type": "pourcentage",
                "valeur": 1.5,
                "base": "recu"
              }
            ]
          }
        ]
      },
      "versMaroc": {
        "actif": true,
        "moyens": [
          {
            "id": "orange",
            "nom": "Orange Money"
          },
          {
            "id": "wave",
            "nom": "Wave"
          }
        ],
        "paliers": [
          {
            "aPartirDe": 0,
            "taux": {
              "unite": "MAD",
              "valeur": 61.8
            },
            "frais": []
          }
        ]
      }
    }
  }
]
$pays$::jsonb) with ordinality as n(nouveau, ordre)
    where not exists (
      select 1 from jsonb_array_elements(donnees->'pays') existant
      where existant->>'id' = nouveau->>'id'
    )
  ), '[]'::jsonb)
)
where id = 1;

-- Vérification : doit afficher 11 pays et 2 réseaux
select jsonb_array_length(donnees->'pays') as nombre_de_pays,
       jsonb_array_length(donnees->'reseaux') as nombre_de_reseaux
from public.configuration where id = 1;