// Generated from packages/contracts/src/http. Run npm run contracts:generate.
export const httpSchemas = {
  "MyAccountSettings": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "email": {
        "type": "string",
        "nullable": true
      },
      "is_active": {
        "type": "boolean"
      },
      "profile": {
        "type": "object",
        "properties": {
          "display_name": {
            "type": "string"
          },
          "username": {
            "type": "string",
            "nullable": true
          },
          "phone": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "display_name",
          "username",
          "phone"
        ],
        "additionalProperties": false
      },
      "owned_systems": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "pending_transfer_id": {
              "type": "string",
              "nullable": true
            },
            "pending_target_user_id": {
              "type": "string",
              "nullable": true
            },
            "pending_target_display_name": {
              "type": "string",
              "nullable": true
            },
            "candidates": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "user_id": {
                    "type": "string"
                  },
                  "display_name": {
                    "type": "string"
                  }
                },
                "required": [
                  "user_id",
                  "display_name"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "id",
            "name",
            "pending_transfer_id",
            "pending_target_user_id",
            "pending_target_display_name",
            "candidates"
          ],
          "additionalProperties": false
        }
      },
      "incoming_transfers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "system_id": {
              "type": "string"
            },
            "system_name": {
              "type": "string"
            },
            "from_display_name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "system_id",
            "system_name",
            "from_display_name"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "user_id",
      "email",
      "is_active",
      "profile",
      "owned_systems",
      "incoming_transfers"
    ],
    "additionalProperties": false
  },
  "SystemCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "attributes": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      },
      "status": {
        "type": "string",
        "enum": [
          "active"
        ]
      }
    },
    "required": [
      "id",
      "game_system_id",
      "character_name",
      "attributes",
      "status"
    ],
    "additionalProperties": false
  },
  "CreateCharacterInput": {
    "type": "object",
    "properties": {
      "character_name": {
        "type": "string"
      },
      "attributes": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      },
      "system_password": {
        "type": "string"
      }
    },
    "required": [
      "character_name",
      "attributes"
    ],
    "additionalProperties": false
  },
  "Chat": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "max_players": {
        "type": "number",
        "nullable": true
      },
      "player_count": {
        "type": "number"
      },
      "permissions": {
        "type": "object",
        "properties": {
          "view": {
            "type": "boolean"
          },
          "enter": {
            "type": "boolean"
          },
          "write": {
            "type": "boolean"
          }
        },
        "required": [
          "view",
          "enter",
          "write"
        ],
        "additionalProperties": false
      },
      "is_member": {
        "type": "boolean"
      },
      "has_player_seat": {
        "type": "boolean"
      },
      "can_manage": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "game_system_id",
      "name",
      "description",
      "status",
      "created_at",
      "max_players",
      "player_count",
      "permissions",
      "is_member",
      "has_player_seat",
      "can_manage"
    ],
    "additionalProperties": false
  },
  "RoomRoleRule": {
    "type": "object",
    "properties": {
      "role": {
        "type": "string",
        "enum": [
          "owner",
          "mod",
          "user"
        ]
      },
      "view": {
        "type": "boolean"
      },
      "enter": {
        "type": "boolean"
      },
      "write": {
        "type": "boolean"
      }
    },
    "required": [
      "role",
      "view",
      "enter",
      "write"
    ],
    "additionalProperties": false
  },
  "RoomUserRule": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "view": {
        "type": "boolean",
        "nullable": true
      },
      "enter": {
        "type": "boolean",
        "nullable": true
      },
      "write": {
        "type": "boolean",
        "nullable": true
      }
    },
    "required": [
      "user_id",
      "view",
      "enter",
      "write"
    ],
    "additionalProperties": false
  },
  "RoomSettingsInput": {
    "type": "object",
    "properties": {
      "max_players": {
        "type": "number",
        "nullable": true
      },
      "roles": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "role": {
              "type": "string",
              "enum": [
                "owner",
                "mod",
                "user"
              ]
            },
            "view": {
              "type": "boolean"
            },
            "enter": {
              "type": "boolean"
            },
            "write": {
              "type": "boolean"
            }
          },
          "required": [
            "role",
            "view",
            "enter",
            "write"
          ],
          "additionalProperties": false
        }
      },
      "users": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "user_id": {
              "type": "string"
            },
            "view": {
              "type": "boolean",
              "nullable": true
            },
            "enter": {
              "type": "boolean",
              "nullable": true
            },
            "write": {
              "type": "boolean",
              "nullable": true
            }
          },
          "required": [
            "user_id",
            "view",
            "enter",
            "write"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "max_players",
      "roles",
      "users"
    ],
    "additionalProperties": false
  },
  "RoomSettings": {
    "type": "object",
    "properties": {
      "chat": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "game_system_id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "description": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "max_players": {
            "type": "number",
            "nullable": true
          },
          "player_count": {
            "type": "number"
          },
          "permissions": {
            "type": "object",
            "properties": {
              "view": {
                "type": "boolean"
              },
              "enter": {
                "type": "boolean"
              },
              "write": {
                "type": "boolean"
              }
            },
            "required": [
              "view",
              "enter",
              "write"
            ],
            "additionalProperties": false
          },
          "is_member": {
            "type": "boolean"
          },
          "has_player_seat": {
            "type": "boolean"
          },
          "can_manage": {
            "type": "boolean"
          }
        },
        "required": [
          "id",
          "game_system_id",
          "name",
          "description",
          "status",
          "created_at",
          "max_players",
          "player_count",
          "permissions",
          "is_member",
          "has_player_seat",
          "can_manage"
        ],
        "additionalProperties": false
      },
      "members": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "user_id": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "role": {
              "type": "string"
            }
          },
          "required": [
            "user_id",
            "display_name",
            "role"
          ],
          "additionalProperties": false
        }
      },
      "roles": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "role": {
              "type": "string",
              "enum": [
                "owner",
                "mod",
                "user"
              ]
            },
            "view": {
              "type": "boolean"
            },
            "enter": {
              "type": "boolean"
            },
            "write": {
              "type": "boolean"
            }
          },
          "required": [
            "role",
            "view",
            "enter",
            "write"
          ],
          "additionalProperties": false
        }
      },
      "users": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "user_id": {
              "type": "string"
            },
            "view": {
              "type": "boolean",
              "nullable": true
            },
            "enter": {
              "type": "boolean",
              "nullable": true
            },
            "write": {
              "type": "boolean",
              "nullable": true
            }
          },
          "required": [
            "user_id",
            "view",
            "enter",
            "write"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "chat",
      "members",
      "roles",
      "users"
    ],
    "additionalProperties": false
  },
  "ChatMessage": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "chat_id": {
        "type": "string"
      },
      "character_id": {
        "type": "string"
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "chat_id",
      "character_id",
      "content",
      "created_at"
    ],
    "additionalProperties": false
  },
  "DailyLoginSystem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "currency_name": {
        "type": "string"
      },
      "is_active": {
        "type": "boolean"
      },
      "daily_login_timezone": {
        "type": "string"
      },
      "daily_login_rewards_enabled": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name",
      "is_active",
      "daily_login_timezone",
      "daily_login_rewards_enabled"
    ],
    "additionalProperties": false
  },
  "DailyLoginCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "character_name",
      "game_system_id"
    ],
    "additionalProperties": false
  },
  "DailyLoginReward": {
    "type": "object",
    "properties": {
      "currency_amount": {
        "type": "number"
      },
      "weekday": {
        "type": "number"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      }
    },
    "required": [
      "weekday",
      "item_id",
      "item_name",
      "quantity"
    ],
    "additionalProperties": false
  },
  "DailyLoginClaim": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name_snapshot": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "weekday": {
        "type": "number"
      },
      "local_claim_date": {
        "type": "string"
      },
      "claimed_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "character_id",
      "item_id",
      "item_name_snapshot",
      "quantity",
      "weekday",
      "local_claim_date",
      "claimed_at"
    ],
    "additionalProperties": false
  },
  "DailyLoginTodayState": {
    "type": "object",
    "properties": {
      "claimed_character_ids": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "status": {
        "type": "string",
        "enum": [
          "available",
          "already_claimed",
          "calendar_unavailable",
          "system_unavailable",
          "unauthorized"
        ]
      },
      "weekday": {
        "type": "number"
      },
      "local_date": {
        "type": "string"
      },
      "timezone": {
        "type": "string"
      },
      "reward": {
        "type": "object",
        "properties": {
          "currency_amount": {
            "type": "number"
          },
          "weekday": {
            "type": "number"
          },
          "item_id": {
            "type": "string"
          },
          "item_name": {
            "type": "string"
          },
          "quantity": {
            "type": "number"
          }
        },
        "required": [
          "weekday",
          "item_id",
          "item_name",
          "quantity"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "claim": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "character_id": {
            "type": "string"
          },
          "item_id": {
            "type": "string"
          },
          "item_name_snapshot": {
            "type": "string"
          },
          "quantity": {
            "type": "number"
          },
          "weekday": {
            "type": "number"
          },
          "local_claim_date": {
            "type": "string"
          },
          "claimed_at": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "character_id",
          "item_id",
          "item_name_snapshot",
          "quantity",
          "weekday",
          "local_claim_date",
          "claimed_at"
        ],
        "additionalProperties": false,
        "nullable": true
      }
    },
    "required": [
      "status"
    ],
    "additionalProperties": false
  },
  "DailyLoginSystemView": {
    "type": "object",
    "properties": {
      "system": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "description": {
            "type": "string",
            "nullable": true
          },
          "currency_name": {
            "type": "string"
          },
          "is_active": {
            "type": "boolean"
          },
          "daily_login_timezone": {
            "type": "string"
          },
          "daily_login_rewards_enabled": {
            "type": "boolean"
          }
        },
        "required": [
          "id",
          "name",
          "is_active",
          "daily_login_timezone",
          "daily_login_rewards_enabled"
        ],
        "additionalProperties": false
      },
      "is_owner": {
        "type": "boolean"
      },
      "can_manage": {
        "type": "boolean"
      },
      "characters": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            },
            "game_system_id": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "character_name",
            "game_system_id"
          ],
          "additionalProperties": false
        }
      },
      "today": {
        "type": "object",
        "properties": {
          "claimed_character_ids": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "status": {
            "type": "string",
            "enum": [
              "available",
              "already_claimed",
              "calendar_unavailable",
              "system_unavailable",
              "unauthorized"
            ]
          },
          "weekday": {
            "type": "number"
          },
          "local_date": {
            "type": "string"
          },
          "timezone": {
            "type": "string"
          },
          "reward": {
            "type": "object",
            "properties": {
              "currency_amount": {
                "type": "number"
              },
              "weekday": {
                "type": "number"
              },
              "item_id": {
                "type": "string"
              },
              "item_name": {
                "type": "string"
              },
              "quantity": {
                "type": "number"
              }
            },
            "required": [
              "weekday",
              "item_id",
              "item_name",
              "quantity"
            ],
            "additionalProperties": false,
            "nullable": true
          },
          "claim": {
            "type": "object",
            "properties": {
              "id": {
                "type": "string"
              },
              "character_id": {
                "type": "string"
              },
              "item_id": {
                "type": "string"
              },
              "item_name_snapshot": {
                "type": "string"
              },
              "quantity": {
                "type": "number"
              },
              "weekday": {
                "type": "number"
              },
              "local_claim_date": {
                "type": "string"
              },
              "claimed_at": {
                "type": "string"
              }
            },
            "required": [
              "id",
              "character_id",
              "item_id",
              "item_name_snapshot",
              "quantity",
              "weekday",
              "local_claim_date",
              "claimed_at"
            ],
            "additionalProperties": false,
            "nullable": true
          }
        },
        "required": [
          "status"
        ],
        "additionalProperties": false,
        "nullable": true
      }
    },
    "required": [
      "system",
      "is_owner",
      "can_manage",
      "characters",
      "today"
    ],
    "additionalProperties": false
  },
  "DailyLoginOwnerCalendar": {
    "type": "object",
    "properties": {
      "system": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "description": {
            "type": "string",
            "nullable": true
          },
          "currency_name": {
            "type": "string"
          },
          "is_active": {
            "type": "boolean"
          },
          "daily_login_timezone": {
            "type": "string"
          },
          "daily_login_rewards_enabled": {
            "type": "boolean"
          }
        },
        "required": [
          "id",
          "name",
          "is_active",
          "daily_login_timezone",
          "daily_login_rewards_enabled"
        ],
        "additionalProperties": false
      },
      "is_active": {
        "type": "boolean"
      },
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "additionalProperties": false
        }
      },
      "rewards": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "currency_amount": {
              "type": "number"
            },
            "weekday": {
              "type": "number"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "weekday",
            "item_id",
            "item_name",
            "quantity"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "system",
      "is_active",
      "items",
      "rewards"
    ],
    "additionalProperties": false
  },
  "DailyLoginScheduleInput": {
    "type": "object",
    "properties": {
      "rewards": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "weekday": {
              "type": "number"
            },
            "item_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "currency_amount": {
              "type": "number"
            }
          },
          "required": [
            "weekday",
            "item_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "is_active": {
        "type": "boolean"
      }
    },
    "required": [
      "rewards",
      "is_active"
    ],
    "additionalProperties": false
  },
  "DailyLoginClaimResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "already_claimed",
          "calendar_unavailable",
          "system_unavailable",
          "unauthorized",
          "claimed",
          "invalid_character"
        ]
      },
      "claim_id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "character_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "weekday": {
        "type": "number"
      },
      "local_claim_date": {
        "type": "string"
      },
      "timezone": {
        "type": "string"
      },
      "xp_awarded": {
        "type": "number"
      },
      "currency_awarded": {
        "type": "number"
      },
      "currency_name": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "xp_awarded"
    ],
    "additionalProperties": false
  },
  "SystemEventInput": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "starts_at": {
        "type": "string"
      },
      "ends_at": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "description",
      "starts_at",
      "ends_at"
    ],
    "additionalProperties": false
  },
  "SystemEvent": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "starts_at": {
        "type": "string"
      },
      "ends_at": {
        "type": "string"
      },
      "started_at": {
        "type": "string",
        "nullable": true
      },
      "created_at": {
        "type": "string"
      },
      "updated_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "game_system_id",
      "title",
      "description",
      "starts_at",
      "ends_at",
      "started_at",
      "created_at",
      "updated_at"
    ],
    "additionalProperties": false
  },
  "CharacterExperienceHistoryItem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "source_type": {
        "type": "string",
        "enum": [
          "custom",
          "daily_login",
          "mission",
          "fight"
        ]
      },
      "source_name": {
        "type": "string"
      },
      "amount": {
        "type": "number"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "source_type",
      "source_name",
      "amount",
      "created_at"
    ],
    "additionalProperties": false
  },
  "ExperienceSourceType": {
    "type": "string",
    "enum": [
      "custom",
      "daily_login",
      "mission",
      "fight"
    ]
  },
  "ExperienceSource": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "source_type": {
        "type": "string",
        "enum": [
          "custom",
          "daily_login",
          "mission",
          "fight"
        ]
      },
      "award_amount": {
        "type": "number"
      },
      "is_enabled": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name",
      "source_type",
      "award_amount",
      "is_enabled"
    ],
    "additionalProperties": false
  },
  "ExperienceSourceInput": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "source_type": {
        "type": "string",
        "enum": [
          "custom",
          "daily_login",
          "mission",
          "fight"
        ]
      },
      "award_amount": {
        "type": "number"
      },
      "is_enabled": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "source_type",
      "award_amount",
      "is_enabled"
    ],
    "additionalProperties": false
  },
  "ExperienceSettings": {
    "type": "object",
    "properties": {
      "game_system_id": {
        "type": "string"
      },
      "xp_per_level": {
        "type": "number"
      },
      "sources": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "source_type": {
              "type": "string",
              "enum": [
                "custom",
                "daily_login",
                "mission",
                "fight"
              ]
            },
            "award_amount": {
              "type": "number"
            },
            "is_enabled": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "name",
            "source_type",
            "award_amount",
            "is_enabled"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "game_system_id",
      "xp_per_level",
      "sources"
    ],
    "additionalProperties": false
  },
  "ExperienceSettingsInput": {
    "type": "object",
    "properties": {
      "xp_per_level": {
        "type": "number"
      },
      "sources": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "name": {
              "type": "string"
            },
            "source_type": {
              "type": "string",
              "enum": [
                "custom",
                "daily_login",
                "mission",
                "fight"
              ]
            },
            "award_amount": {
              "type": "number"
            },
            "is_enabled": {
              "type": "boolean"
            },
            "id": {
              "type": "string"
            }
          },
          "required": [
            "name",
            "source_type",
            "award_amount",
            "is_enabled"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "xp_per_level",
      "sources"
    ],
    "additionalProperties": false
  },
  "CharacterExperienceSummary": {
    "type": "object",
    "properties": {
      "character_id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "total_xp": {
        "type": "number"
      },
      "level": {
        "type": "number"
      },
      "xp_in_level": {
        "type": "number"
      },
      "xp_to_next_level": {
        "type": "number"
      },
      "history": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "source_type": {
              "type": "string",
              "enum": [
                "custom",
                "daily_login",
                "mission",
                "fight"
              ]
            },
            "source_name": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "source_type",
            "source_name",
            "amount",
            "created_at"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "character_id",
      "game_system_id",
      "total_xp",
      "level",
      "xp_in_level",
      "xp_to_next_level",
      "history"
    ],
    "additionalProperties": false
  },
  "CharacterInventoryStack": {
    "type": "object",
    "properties": {
      "stack_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "item_type": {
        "type": "string"
      },
      "rules_data": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      },
      "quantity": {
        "type": "number"
      },
      "metadata": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      }
    },
    "required": [
      "stack_id",
      "item_id",
      "item_name",
      "description",
      "item_type",
      "rules_data",
      "quantity",
      "metadata"
    ],
    "additionalProperties": false
  },
  "CharacterInventory": {
    "type": "object",
    "properties": {
      "character": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "game_system_id": {
            "type": "string"
          },
          "character_name": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "game_system_id",
          "character_name"
        ],
        "additionalProperties": false
      },
      "stacks": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "description": {
              "type": "string",
              "nullable": true
            },
            "item_type": {
              "type": "string"
            },
            "rules_data": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            },
            "quantity": {
              "type": "number"
            },
            "metadata": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            }
          },
          "required": [
            "stack_id",
            "item_id",
            "item_name",
            "description",
            "item_type",
            "rules_data",
            "quantity",
            "metadata"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "character",
      "stacks"
    ],
    "additionalProperties": false
  },
  "LobbySectionId": {
    "type": "string",
    "enum": [
      "events",
      "system-presentation",
      "matchmaking",
      "store",
      "chat",
      "character-sheet"
    ]
  },
  "SystemLobbySettings": {
    "type": "object",
    "properties": {
      "section_order": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "events",
            "system-presentation",
            "matchmaking",
            "store",
            "chat",
            "character-sheet"
          ]
        }
      },
      "hidden_sections": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "events",
            "system-presentation",
            "matchmaking",
            "store",
            "chat",
            "character-sheet"
          ]
        }
      },
      "welcome_title": {
        "type": "string"
      },
      "welcome_message": {
        "type": "string"
      },
      "accent_color": {
        "type": "string"
      }
    },
    "required": [
      "section_order",
      "hidden_sections",
      "welcome_title",
      "welcome_message",
      "accent_color"
    ],
    "additionalProperties": false
  },
  "DirectMessage": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "sender_user_id": {
        "type": "string"
      },
      "recipient_user_id": {
        "type": "string"
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "sender_user_id",
      "recipient_user_id",
      "content",
      "created_at"
    ],
    "additionalProperties": false
  },
  "DirectConversation": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "user_id": {
        "type": "string"
      },
      "display_name": {
        "type": "string",
        "nullable": true
      },
      "username": {
        "type": "string",
        "nullable": true
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "sender_user_id": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "user_id",
      "display_name",
      "username",
      "content",
      "created_at"
    ],
    "additionalProperties": false
  },
  "SocialGroup": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "owner_user_id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "owner_user_id",
      "created_at"
    ],
    "additionalProperties": false
  },
  "SocialGroupMember": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "username": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "user_id",
      "display_name",
      "username"
    ],
    "additionalProperties": false
  },
  "SocialGroupMessage": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "group_id": {
        "type": "string"
      },
      "sender_user_id": {
        "type": "string"
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "group_id",
      "sender_user_id",
      "content",
      "created_at"
    ],
    "additionalProperties": false
  },
  "NotificationType": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "string",
        "enum": [
          "system_role_changed"
        ]
      },
      {
        "type": "string",
        "enum": [
          "system_announcement"
        ]
      }
    ]
  },
  "NotificationItem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string",
        "nullable": true
      },
      "type": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "string",
            "enum": [
              "system_role_changed"
            ]
          },
          {
            "type": "string",
            "enum": [
              "system_announcement"
            ]
          }
        ]
      },
      "payload": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      },
      "read_at": {
        "type": "string",
        "nullable": true
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "game_system_id",
      "type",
      "payload",
      "read_at",
      "created_at"
    ],
    "additionalProperties": false
  },
  "MyNotificationsResponse": {
    "type": "object",
    "properties": {
      "notifications": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "game_system_id": {
              "type": "string",
              "nullable": true
            },
            "type": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "string",
                  "enum": [
                    "system_role_changed"
                  ]
                },
                {
                  "type": "string",
                  "enum": [
                    "system_announcement"
                  ]
                }
              ]
            },
            "payload": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            },
            "read_at": {
              "type": "string",
              "nullable": true
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "game_system_id",
            "type",
            "payload",
            "read_at",
            "created_at"
          ],
          "additionalProperties": false
        }
      },
      "unread_count": {
        "type": "number"
      },
      "limit": {
        "type": "number"
      },
      "offset": {
        "type": "number"
      }
    },
    "required": [
      "notifications",
      "unread_count",
      "limit",
      "offset"
    ],
    "additionalProperties": false
  },
  "SystemAnnouncementInput": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "body"
    ],
    "additionalProperties": false
  },
  "ProfilePatchInput": {
    "type": "object",
    "properties": {
      "display_name": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      }
    },
    "additionalProperties": false
  },
  "ProfilePatch": {
    "type": "object",
    "properties": {
      "display_name": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      }
    },
    "additionalProperties": false
  },
  "Profile": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "username": {
        "type": "string",
        "nullable": true
      },
      "username_change_used": {
        "type": "boolean"
      },
      "display_name": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "user_id",
      "username",
      "username_change_used",
      "display_name",
      "avatar_url",
      "banner_url",
      "bio",
      "status",
      "interests",
      "phone"
    ],
    "additionalProperties": false
  },
  "CharacterSheetFieldType": {
    "type": "string",
    "enum": [
      "number",
      "short_text",
      "long_text",
      "single_select"
    ]
  },
  "CharacterSheetField": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "type": {
        "type": "string",
        "enum": [
          "number",
          "short_text",
          "long_text",
          "single_select"
        ]
      },
      "required": {
        "type": "boolean"
      },
      "position": {
        "type": "number"
      },
      "show_on_card": {
        "type": "boolean"
      },
      "options": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "option_labels": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "string"
        }
      }
    },
    "required": [
      "key",
      "label",
      "type",
      "required",
      "position",
      "show_on_card"
    ],
    "additionalProperties": false
  },
  "CharacterSheetOption": {
    "type": "object",
    "properties": {
      "label": {
        "type": "string"
      },
      "value": {
        "type": "string"
      },
      "condition": {
        "type": "object",
        "properties": {
          "logic": {
            "type": "string",
            "enum": [
              "any",
              "all"
            ]
          },
          "rules": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "component_key": {
                  "type": "string"
                },
                "operator": {
                  "type": "string",
                  "enum": [
                    "equals",
                    "not_equals",
                    "contains",
                    "not_contains",
                    "is_filled",
                    "is_empty"
                  ]
                },
                "value": {
                  "type": "string"
                }
              },
              "required": [
                "component_key",
                "operator"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "logic",
          "rules"
        ],
        "additionalProperties": false
      },
      "image_url": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      },
      "width": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "rotation": {
        "type": "number"
      }
    },
    "required": [
      "label"
    ],
    "additionalProperties": false
  },
  "CharacterSheetCondition": {
    "type": "object",
    "properties": {
      "logic": {
        "type": "string",
        "enum": [
          "any",
          "all"
        ]
      },
      "rules": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "component_key": {
              "type": "string"
            },
            "operator": {
              "type": "string",
              "enum": [
                "equals",
                "not_equals",
                "contains",
                "not_contains",
                "is_filled",
                "is_empty"
              ]
            },
            "value": {
              "type": "string"
            }
          },
          "required": [
            "component_key",
            "operator"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "logic",
      "rules"
    ],
    "additionalProperties": false
  },
  "CharacterSheetVisualElementBase": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "composition_key": {
        "type": "string"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      },
      "width": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "rotation": {
        "type": "number"
      }
    },
    "required": [
      "key",
      "x",
      "y",
      "width",
      "height",
      "rotation"
    ],
    "additionalProperties": false
  },
  "CharacterSheetVisualElement": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "composition_key": {
            "type": "string"
          },
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          },
          "width": {
            "type": "number"
          },
          "height": {
            "type": "number"
          },
          "rotation": {
            "type": "number"
          },
          "type": {
            "type": "string",
            "enum": [
              "text"
            ]
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "key",
          "x",
          "y",
          "width",
          "height",
          "rotation",
          "type",
          "text"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "composition_key": {
            "type": "string"
          },
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          },
          "width": {
            "type": "number"
          },
          "height": {
            "type": "number"
          },
          "rotation": {
            "type": "number"
          },
          "type": {
            "type": "string",
            "enum": [
              "image"
            ]
          },
          "image_url": {
            "type": "string"
          },
          "description": {
            "type": "string"
          }
        },
        "required": [
          "key",
          "x",
          "y",
          "width",
          "height",
          "rotation",
          "type",
          "image_url"
        ],
        "additionalProperties": false
      }
    ]
  },
  "CharacterSheetComponentBase": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "required": {
        "type": "boolean"
      },
      "position": {
        "type": "number"
      },
      "width": {
        "type": "string",
        "enum": [
          "full",
          "half",
          "third"
        ]
      },
      "show_on_card": {
        "type": "boolean"
      }
    },
    "required": [
      "key",
      "label",
      "required",
      "position",
      "width",
      "show_on_card"
    ],
    "additionalProperties": false
  },
  "CharacterSheetComponent": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "required": {
            "type": "boolean"
          },
          "position": {
            "type": "number"
          },
          "width": {
            "type": "string",
            "enum": [
              "full",
              "half",
              "third"
            ]
          },
          "show_on_card": {
            "type": "boolean"
          },
          "type": {
            "type": "string",
            "enum": [
              "short_text"
            ]
          }
        },
        "required": [
          "key",
          "label",
          "required",
          "position",
          "width",
          "show_on_card",
          "type"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "required": {
            "type": "boolean"
          },
          "position": {
            "type": "number"
          },
          "width": {
            "type": "string",
            "enum": [
              "full",
              "half",
              "third"
            ]
          },
          "show_on_card": {
            "type": "boolean"
          },
          "type": {
            "type": "string",
            "enum": [
              "long_text"
            ]
          }
        },
        "required": [
          "key",
          "label",
          "required",
          "position",
          "width",
          "show_on_card",
          "type"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "required": {
            "type": "boolean"
          },
          "position": {
            "type": "number"
          },
          "width": {
            "type": "string",
            "enum": [
              "full",
              "half",
              "third"
            ]
          },
          "show_on_card": {
            "type": "boolean"
          },
          "type": {
            "type": "string",
            "enum": [
              "number"
            ]
          }
        },
        "required": [
          "key",
          "label",
          "required",
          "position",
          "width",
          "show_on_card",
          "type"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "required": {
            "type": "boolean"
          },
          "position": {
            "type": "number"
          },
          "width": {
            "type": "string",
            "enum": [
              "full",
              "half",
              "third"
            ]
          },
          "show_on_card": {
            "type": "boolean"
          },
          "type": {
            "type": "string",
            "enum": [
              "single_select"
            ]
          },
          "presentation": {
            "type": "string",
            "enum": [
              "select",
              "cards",
              "canvas"
            ]
          },
          "selection_mode": {
            "type": "string",
            "enum": [
              "single",
              "multiple"
            ]
          },
          "composition_key": {
            "type": "string"
          },
          "options": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "label": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                },
                "condition": {
                  "type": "object",
                  "properties": {
                    "logic": {
                      "type": "string",
                      "enum": [
                        "any",
                        "all"
                      ]
                    },
                    "rules": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "component_key": {
                            "type": "string"
                          },
                          "operator": {
                            "type": "string",
                            "enum": [
                              "equals",
                              "not_equals",
                              "contains",
                              "not_contains",
                              "is_filled",
                              "is_empty"
                            ]
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "component_key",
                          "operator"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "logic",
                    "rules"
                  ],
                  "additionalProperties": false
                },
                "image_url": {
                  "type": "string"
                },
                "description": {
                  "type": "string"
                },
                "x": {
                  "type": "number"
                },
                "y": {
                  "type": "number"
                },
                "width": {
                  "type": "number"
                },
                "height": {
                  "type": "number"
                },
                "rotation": {
                  "type": "number"
                }
              },
              "required": [
                "label"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "key",
          "label",
          "required",
          "position",
          "width",
          "show_on_card",
          "type",
          "presentation",
          "options"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "required": {
            "type": "boolean"
          },
          "position": {
            "type": "number"
          },
          "width": {
            "type": "string",
            "enum": [
              "full",
              "half",
              "third"
            ]
          },
          "show_on_card": {
            "type": "boolean"
          },
          "type": {
            "type": "string",
            "enum": [
              "visual_composition"
            ]
          },
          "composition_key": {
            "type": "string"
          },
          "condition": {
            "type": "object",
            "properties": {
              "logic": {
                "type": "string",
                "enum": [
                  "any",
                  "all"
                ]
              },
              "rules": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "component_key": {
                      "type": "string"
                    },
                    "operator": {
                      "type": "string",
                      "enum": [
                        "equals",
                        "not_equals",
                        "contains",
                        "not_contains",
                        "is_filled",
                        "is_empty"
                      ]
                    },
                    "value": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "component_key",
                    "operator"
                  ],
                  "additionalProperties": false
                }
              }
            },
            "required": [
              "logic",
              "rules"
            ],
            "additionalProperties": false
          }
        },
        "required": [
          "key",
          "label",
          "required",
          "position",
          "width",
          "show_on_card",
          "type",
          "composition_key"
        ],
        "additionalProperties": false
      }
    ]
  },
  "CharacterSheetStep": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "position": {
        "type": "number"
      },
      "components": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "position": {
                  "type": "number"
                },
                "width": {
                  "type": "string",
                  "enum": [
                    "full",
                    "half",
                    "third"
                  ]
                },
                "show_on_card": {
                  "type": "boolean"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "short_text"
                  ]
                }
              },
              "required": [
                "key",
                "label",
                "required",
                "position",
                "width",
                "show_on_card",
                "type"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "position": {
                  "type": "number"
                },
                "width": {
                  "type": "string",
                  "enum": [
                    "full",
                    "half",
                    "third"
                  ]
                },
                "show_on_card": {
                  "type": "boolean"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "long_text"
                  ]
                }
              },
              "required": [
                "key",
                "label",
                "required",
                "position",
                "width",
                "show_on_card",
                "type"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "position": {
                  "type": "number"
                },
                "width": {
                  "type": "string",
                  "enum": [
                    "full",
                    "half",
                    "third"
                  ]
                },
                "show_on_card": {
                  "type": "boolean"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "number"
                  ]
                }
              },
              "required": [
                "key",
                "label",
                "required",
                "position",
                "width",
                "show_on_card",
                "type"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "position": {
                  "type": "number"
                },
                "width": {
                  "type": "string",
                  "enum": [
                    "full",
                    "half",
                    "third"
                  ]
                },
                "show_on_card": {
                  "type": "boolean"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "single_select"
                  ]
                },
                "presentation": {
                  "type": "string",
                  "enum": [
                    "select",
                    "cards",
                    "canvas"
                  ]
                },
                "selection_mode": {
                  "type": "string",
                  "enum": [
                    "single",
                    "multiple"
                  ]
                },
                "composition_key": {
                  "type": "string"
                },
                "options": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "label": {
                        "type": "string"
                      },
                      "value": {
                        "type": "string"
                      },
                      "condition": {
                        "type": "object",
                        "properties": {
                          "logic": {
                            "type": "string",
                            "enum": [
                              "any",
                              "all"
                            ]
                          },
                          "rules": {
                            "type": "array",
                            "items": {
                              "type": "object",
                              "properties": {
                                "component_key": {
                                  "type": "string"
                                },
                                "operator": {
                                  "type": "string",
                                  "enum": [
                                    "equals",
                                    "not_equals",
                                    "contains",
                                    "not_contains",
                                    "is_filled",
                                    "is_empty"
                                  ]
                                },
                                "value": {
                                  "type": "string"
                                }
                              },
                              "required": [
                                "component_key",
                                "operator"
                              ],
                              "additionalProperties": false
                            }
                          }
                        },
                        "required": [
                          "logic",
                          "rules"
                        ],
                        "additionalProperties": false
                      },
                      "image_url": {
                        "type": "string"
                      },
                      "description": {
                        "type": "string"
                      },
                      "x": {
                        "type": "number"
                      },
                      "y": {
                        "type": "number"
                      },
                      "width": {
                        "type": "number"
                      },
                      "height": {
                        "type": "number"
                      },
                      "rotation": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "label"
                    ],
                    "additionalProperties": false
                  }
                }
              },
              "required": [
                "key",
                "label",
                "required",
                "position",
                "width",
                "show_on_card",
                "type",
                "presentation",
                "options"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "required": {
                  "type": "boolean"
                },
                "position": {
                  "type": "number"
                },
                "width": {
                  "type": "string",
                  "enum": [
                    "full",
                    "half",
                    "third"
                  ]
                },
                "show_on_card": {
                  "type": "boolean"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "visual_composition"
                  ]
                },
                "composition_key": {
                  "type": "string"
                },
                "condition": {
                  "type": "object",
                  "properties": {
                    "logic": {
                      "type": "string",
                      "enum": [
                        "any",
                        "all"
                      ]
                    },
                    "rules": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "component_key": {
                            "type": "string"
                          },
                          "operator": {
                            "type": "string",
                            "enum": [
                              "equals",
                              "not_equals",
                              "contains",
                              "not_contains",
                              "is_filled",
                              "is_empty"
                            ]
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "component_key",
                          "operator"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "logic",
                    "rules"
                  ],
                  "additionalProperties": false
                }
              },
              "required": [
                "key",
                "label",
                "required",
                "position",
                "width",
                "show_on_card",
                "type",
                "composition_key"
              ],
              "additionalProperties": false
            }
          ]
        }
      },
      "elements": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "composition_key": {
                  "type": "string"
                },
                "x": {
                  "type": "number"
                },
                "y": {
                  "type": "number"
                },
                "width": {
                  "type": "number"
                },
                "height": {
                  "type": "number"
                },
                "rotation": {
                  "type": "number"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "text"
                  ]
                },
                "text": {
                  "type": "string"
                }
              },
              "required": [
                "key",
                "x",
                "y",
                "width",
                "height",
                "rotation",
                "type",
                "text"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "composition_key": {
                  "type": "string"
                },
                "x": {
                  "type": "number"
                },
                "y": {
                  "type": "number"
                },
                "width": {
                  "type": "number"
                },
                "height": {
                  "type": "number"
                },
                "rotation": {
                  "type": "number"
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "image"
                  ]
                },
                "image_url": {
                  "type": "string"
                },
                "description": {
                  "type": "string"
                }
              },
              "required": [
                "key",
                "x",
                "y",
                "width",
                "height",
                "rotation",
                "type",
                "image_url"
              ],
              "additionalProperties": false
            }
          ]
        }
      }
    },
    "required": [
      "key",
      "label",
      "position",
      "components"
    ],
    "additionalProperties": false
  },
  "CharacterSheetLayoutMode": {
    "type": "string",
    "enum": [
      "single_page",
      "step_by_step"
    ]
  },
  "CharacterSheetDefinition": {
    "type": "object",
    "properties": {
      "version": {
        "type": "number",
        "enum": [
          1
        ]
      },
      "layout_mode": {
        "type": "string",
        "enum": [
          "single_page",
          "step_by_step"
        ]
      },
      "steps": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "position": {
              "type": "number"
            },
            "components": {
              "type": "array",
              "items": {
                "anyOf": [
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "label": {
                        "type": "string"
                      },
                      "required": {
                        "type": "boolean"
                      },
                      "position": {
                        "type": "number"
                      },
                      "width": {
                        "type": "string",
                        "enum": [
                          "full",
                          "half",
                          "third"
                        ]
                      },
                      "show_on_card": {
                        "type": "boolean"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "short_text"
                        ]
                      }
                    },
                    "required": [
                      "key",
                      "label",
                      "required",
                      "position",
                      "width",
                      "show_on_card",
                      "type"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "label": {
                        "type": "string"
                      },
                      "required": {
                        "type": "boolean"
                      },
                      "position": {
                        "type": "number"
                      },
                      "width": {
                        "type": "string",
                        "enum": [
                          "full",
                          "half",
                          "third"
                        ]
                      },
                      "show_on_card": {
                        "type": "boolean"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "long_text"
                        ]
                      }
                    },
                    "required": [
                      "key",
                      "label",
                      "required",
                      "position",
                      "width",
                      "show_on_card",
                      "type"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "label": {
                        "type": "string"
                      },
                      "required": {
                        "type": "boolean"
                      },
                      "position": {
                        "type": "number"
                      },
                      "width": {
                        "type": "string",
                        "enum": [
                          "full",
                          "half",
                          "third"
                        ]
                      },
                      "show_on_card": {
                        "type": "boolean"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "number"
                        ]
                      }
                    },
                    "required": [
                      "key",
                      "label",
                      "required",
                      "position",
                      "width",
                      "show_on_card",
                      "type"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "label": {
                        "type": "string"
                      },
                      "required": {
                        "type": "boolean"
                      },
                      "position": {
                        "type": "number"
                      },
                      "width": {
                        "type": "string",
                        "enum": [
                          "full",
                          "half",
                          "third"
                        ]
                      },
                      "show_on_card": {
                        "type": "boolean"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "single_select"
                        ]
                      },
                      "presentation": {
                        "type": "string",
                        "enum": [
                          "select",
                          "cards",
                          "canvas"
                        ]
                      },
                      "selection_mode": {
                        "type": "string",
                        "enum": [
                          "single",
                          "multiple"
                        ]
                      },
                      "composition_key": {
                        "type": "string"
                      },
                      "options": {
                        "type": "array",
                        "items": {
                          "type": "object",
                          "properties": {
                            "label": {
                              "type": "string"
                            },
                            "value": {
                              "type": "string"
                            },
                            "condition": {
                              "type": "object",
                              "properties": {
                                "logic": {
                                  "type": "string",
                                  "enum": [
                                    "any",
                                    "all"
                                  ]
                                },
                                "rules": {
                                  "type": "array",
                                  "items": {
                                    "type": "object",
                                    "properties": {
                                      "component_key": {
                                        "type": "string"
                                      },
                                      "operator": {
                                        "type": "string",
                                        "enum": [
                                          "equals",
                                          "not_equals",
                                          "contains",
                                          "not_contains",
                                          "is_filled",
                                          "is_empty"
                                        ]
                                      },
                                      "value": {
                                        "type": "string"
                                      }
                                    },
                                    "required": [
                                      "component_key",
                                      "operator"
                                    ],
                                    "additionalProperties": false
                                  }
                                }
                              },
                              "required": [
                                "logic",
                                "rules"
                              ],
                              "additionalProperties": false
                            },
                            "image_url": {
                              "type": "string"
                            },
                            "description": {
                              "type": "string"
                            },
                            "x": {
                              "type": "number"
                            },
                            "y": {
                              "type": "number"
                            },
                            "width": {
                              "type": "number"
                            },
                            "height": {
                              "type": "number"
                            },
                            "rotation": {
                              "type": "number"
                            }
                          },
                          "required": [
                            "label"
                          ],
                          "additionalProperties": false
                        }
                      }
                    },
                    "required": [
                      "key",
                      "label",
                      "required",
                      "position",
                      "width",
                      "show_on_card",
                      "type",
                      "presentation",
                      "options"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "label": {
                        "type": "string"
                      },
                      "required": {
                        "type": "boolean"
                      },
                      "position": {
                        "type": "number"
                      },
                      "width": {
                        "type": "string",
                        "enum": [
                          "full",
                          "half",
                          "third"
                        ]
                      },
                      "show_on_card": {
                        "type": "boolean"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "visual_composition"
                        ]
                      },
                      "composition_key": {
                        "type": "string"
                      },
                      "condition": {
                        "type": "object",
                        "properties": {
                          "logic": {
                            "type": "string",
                            "enum": [
                              "any",
                              "all"
                            ]
                          },
                          "rules": {
                            "type": "array",
                            "items": {
                              "type": "object",
                              "properties": {
                                "component_key": {
                                  "type": "string"
                                },
                                "operator": {
                                  "type": "string",
                                  "enum": [
                                    "equals",
                                    "not_equals",
                                    "contains",
                                    "not_contains",
                                    "is_filled",
                                    "is_empty"
                                  ]
                                },
                                "value": {
                                  "type": "string"
                                }
                              },
                              "required": [
                                "component_key",
                                "operator"
                              ],
                              "additionalProperties": false
                            }
                          }
                        },
                        "required": [
                          "logic",
                          "rules"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "required": [
                      "key",
                      "label",
                      "required",
                      "position",
                      "width",
                      "show_on_card",
                      "type",
                      "composition_key"
                    ],
                    "additionalProperties": false
                  }
                ]
              }
            },
            "elements": {
              "type": "array",
              "items": {
                "anyOf": [
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "composition_key": {
                        "type": "string"
                      },
                      "x": {
                        "type": "number"
                      },
                      "y": {
                        "type": "number"
                      },
                      "width": {
                        "type": "number"
                      },
                      "height": {
                        "type": "number"
                      },
                      "rotation": {
                        "type": "number"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "text"
                        ]
                      },
                      "text": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "key",
                      "x",
                      "y",
                      "width",
                      "height",
                      "rotation",
                      "type",
                      "text"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "key": {
                        "type": "string"
                      },
                      "composition_key": {
                        "type": "string"
                      },
                      "x": {
                        "type": "number"
                      },
                      "y": {
                        "type": "number"
                      },
                      "width": {
                        "type": "number"
                      },
                      "height": {
                        "type": "number"
                      },
                      "rotation": {
                        "type": "number"
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "image"
                        ]
                      },
                      "image_url": {
                        "type": "string"
                      },
                      "description": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "key",
                      "x",
                      "y",
                      "width",
                      "height",
                      "rotation",
                      "type",
                      "image_url"
                    ],
                    "additionalProperties": false
                  }
                ]
              }
            }
          },
          "required": [
            "key",
            "label",
            "position",
            "components"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "version",
      "steps"
    ],
    "additionalProperties": false
  },
  "SocialProfile": {
    "type": "object",
    "properties": {
      "username": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      },
      "user_id": {
        "type": "string"
      },
      "username_change_used": {
        "type": "boolean"
      }
    },
    "required": [
      "username",
      "display_name",
      "avatar_url",
      "banner_url",
      "bio",
      "status",
      "interests",
      "phone",
      "user_id",
      "username_change_used"
    ],
    "additionalProperties": false
  },
  "FriendRequestItem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      },
      "user_id": {
        "type": "string"
      },
      "username_change_used": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "created_at",
      "username",
      "display_name",
      "avatar_url",
      "banner_url",
      "bio",
      "status",
      "interests",
      "phone",
      "user_id",
      "username_change_used"
    ],
    "additionalProperties": false
  },
  "FriendItem": {
    "type": "object",
    "properties": {
      "since": {
        "type": "string"
      },
      "username": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "phone": {
        "type": "string",
        "nullable": true
      },
      "user_id": {
        "type": "string"
      },
      "username_change_used": {
        "type": "boolean"
      }
    },
    "required": [
      "since",
      "username",
      "display_name",
      "avatar_url",
      "banner_url",
      "bio",
      "status",
      "interests",
      "phone",
      "user_id",
      "username_change_used"
    ],
    "additionalProperties": false
  },
  "FriendshipList": {
    "type": "object",
    "properties": {
      "friends": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "since": {
              "type": "string"
            },
            "username": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "avatar_url": {
              "type": "string",
              "nullable": true
            },
            "banner_url": {
              "type": "string",
              "nullable": true
            },
            "bio": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "nullable": true
            },
            "interests": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "phone": {
              "type": "string",
              "nullable": true
            },
            "user_id": {
              "type": "string"
            },
            "username_change_used": {
              "type": "boolean"
            }
          },
          "required": [
            "since",
            "username",
            "display_name",
            "avatar_url",
            "banner_url",
            "bio",
            "status",
            "interests",
            "phone",
            "user_id",
            "username_change_used"
          ],
          "additionalProperties": false
        }
      },
      "incoming_requests": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "username": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "avatar_url": {
              "type": "string",
              "nullable": true
            },
            "banner_url": {
              "type": "string",
              "nullable": true
            },
            "bio": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "nullable": true
            },
            "interests": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "phone": {
              "type": "string",
              "nullable": true
            },
            "user_id": {
              "type": "string"
            },
            "username_change_used": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "created_at",
            "username",
            "display_name",
            "avatar_url",
            "banner_url",
            "bio",
            "status",
            "interests",
            "phone",
            "user_id",
            "username_change_used"
          ],
          "additionalProperties": false
        }
      },
      "outgoing_requests": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "username": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "avatar_url": {
              "type": "string",
              "nullable": true
            },
            "banner_url": {
              "type": "string",
              "nullable": true
            },
            "bio": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "nullable": true
            },
            "interests": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "phone": {
              "type": "string",
              "nullable": true
            },
            "user_id": {
              "type": "string"
            },
            "username_change_used": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "created_at",
            "username",
            "display_name",
            "avatar_url",
            "banner_url",
            "bio",
            "status",
            "interests",
            "phone",
            "user_id",
            "username_change_used"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "friends",
      "incoming_requests",
      "outgoing_requests"
    ],
    "additionalProperties": false
  },
  "SocialInvitationItem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "chat_id": {
        "type": "string",
        "nullable": true
      },
      "system_name": {
        "type": "string"
      },
      "chat_name": {
        "type": "string",
        "nullable": true
      },
      "username": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "inviter_user_id": {
        "type": "string"
      },
      "invitee_user_id": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "game_system_id",
      "chat_id",
      "system_name",
      "chat_name",
      "username",
      "display_name",
      "created_at",
      "status"
    ],
    "additionalProperties": false
  },
  "SocialInvitationList": {
    "type": "object",
    "properties": {
      "owner_approvals": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "game_system_id": {
              "type": "string"
            },
            "chat_id": {
              "type": "string",
              "nullable": true
            },
            "system_name": {
              "type": "string"
            },
            "chat_name": {
              "type": "string",
              "nullable": true
            },
            "username": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "status": {
              "type": "string"
            },
            "inviter_user_id": {
              "type": "string"
            },
            "invitee_user_id": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "game_system_id",
            "chat_id",
            "system_name",
            "chat_name",
            "username",
            "display_name",
            "created_at",
            "status"
          ],
          "additionalProperties": false
        }
      },
      "recipient_invitations": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "game_system_id": {
              "type": "string"
            },
            "chat_id": {
              "type": "string",
              "nullable": true
            },
            "system_name": {
              "type": "string"
            },
            "chat_name": {
              "type": "string",
              "nullable": true
            },
            "username": {
              "type": "string"
            },
            "display_name": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            },
            "status": {
              "type": "string"
            },
            "inviter_user_id": {
              "type": "string"
            },
            "invitee_user_id": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "game_system_id",
            "chat_id",
            "system_name",
            "chat_name",
            "username",
            "display_name",
            "created_at",
            "status"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "owner_approvals",
      "recipient_invitations"
    ],
    "additionalProperties": false
  },
  "PublicPlayerProfile": {
    "type": "object",
    "properties": {
      "username": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      },
      "avatar_url": {
        "type": "string",
        "nullable": true
      },
      "banner_url": {
        "type": "string",
        "nullable": true
      },
      "bio": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "nullable": true
      },
      "interests": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "user_id": {
        "type": "string"
      }
    },
    "required": [
      "username",
      "display_name",
      "avatar_url",
      "banner_url",
      "bio",
      "status",
      "interests",
      "user_id"
    ],
    "additionalProperties": false
  },
  "PublicPlayerSystem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "name",
      "description"
    ],
    "additionalProperties": false
  },
  "ProfileComment": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      },
      "author_user_id": {
        "type": "string"
      },
      "author_username": {
        "type": "string"
      },
      "author_display_name": {
        "type": "string"
      },
      "author_avatar_url": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "content",
      "created_at",
      "author_user_id",
      "author_username",
      "author_display_name",
      "author_avatar_url"
    ],
    "additionalProperties": false
  },
  "StoreOffer": {
    "type": "object",
    "properties": {
      "store_product_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "item_description": {
        "type": "string",
        "nullable": true
      },
      "item_image_url": {
        "type": "string",
        "nullable": true
      },
      "item_type": {
        "type": "string"
      },
      "price": {
        "type": "number"
      },
      "is_available": {
        "type": "boolean"
      }
    },
    "required": [
      "item_id",
      "item_name",
      "price",
      "is_available"
    ],
    "additionalProperties": false
  },
  "OwnerStore": {
    "type": "object",
    "properties": {
      "currency_name": {
        "type": "string"
      },
      "currency_image_url": {
        "type": "string",
        "nullable": true
      },
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "description": {
              "type": "string",
              "nullable": true
            },
            "image_url": {
              "type": "string",
              "nullable": true
            },
            "item_type": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "additionalProperties": false
        }
      },
      "offers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "store_product_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "item_description": {
              "type": "string",
              "nullable": true
            },
            "item_image_url": {
              "type": "string",
              "nullable": true
            },
            "item_type": {
              "type": "string"
            },
            "price": {
              "type": "number"
            },
            "is_available": {
              "type": "boolean"
            }
          },
          "required": [
            "item_id",
            "item_name",
            "price",
            "is_available"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "currency_name",
      "items",
      "offers"
    ],
    "additionalProperties": false
  },
  "StoreCurrencyFieldUpdate": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "currency_name": {
            "type": "string"
          }
        },
        "required": [
          "currency_name"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "currency_image_url": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "currency_image_url"
        ],
        "additionalProperties": false
      }
    ]
  },
  "StoreOfferFieldUpdate": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "price": {
            "type": "number"
          }
        },
        "required": [
          "price"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "is_available": {
            "type": "boolean"
          }
        },
        "required": [
          "is_available"
        ],
        "additionalProperties": false
      }
    ]
  },
  "StoreItem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "item_type": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "additionalProperties": false
  },
  "CharacterStore": {
    "type": "object",
    "properties": {
      "currency_name": {
        "type": "string"
      },
      "character_id": {
        "type": "string"
      },
      "balance": {
        "type": "number"
      },
      "offers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "store_product_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "item_description": {
              "type": "string",
              "nullable": true
            },
            "item_image_url": {
              "type": "string",
              "nullable": true
            },
            "item_type": {
              "type": "string"
            },
            "price": {
              "type": "number"
            },
            "is_available": {
              "type": "boolean"
            }
          },
          "required": [
            "item_id",
            "item_name",
            "price",
            "is_available"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "currency_name",
      "character_id",
      "balance",
      "offers"
    ],
    "additionalProperties": false
  },
  "StoreSettingsInput": {
    "type": "object",
    "properties": {
      "currency_name": {
        "type": "string"
      },
      "offers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "store_product_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "price": {
              "type": "number"
            },
            "is_available": {
              "type": "boolean"
            }
          },
          "required": [
            "item_id",
            "price",
            "is_available"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "currency_name",
      "offers"
    ],
    "additionalProperties": false
  },
  "CreateStoreItemInput": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "item_type": {
        "type": "string",
        "enum": [
          "consumable",
          "equipment",
          "misc"
        ]
      },
      "image_url": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "name",
      "item_type"
    ],
    "additionalProperties": false
  },
  "StorePurchaseResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "purchased"
        ]
      },
      "balance": {
        "type": "number"
      },
      "purchase_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "amount_charged": {
        "type": "number"
      },
      "currency_name": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "balance",
      "purchase_id",
      "item_id",
      "item_name",
      "quantity",
      "amount_charged",
      "currency_name"
    ],
    "additionalProperties": false
  },
  "LobbyRoomKind": {
    "type": "string",
    "enum": [
      "locality",
      "arena",
      "table"
    ]
  },
  "LobbyRoom": {
    "type": "object",
    "properties": {
      "chat": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "game_system_id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "description": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "max_players": {
            "type": "number",
            "nullable": true
          },
          "player_count": {
            "type": "number"
          },
          "permissions": {
            "type": "object",
            "properties": {
              "view": {
                "type": "boolean"
              },
              "enter": {
                "type": "boolean"
              },
              "write": {
                "type": "boolean"
              }
            },
            "required": [
              "view",
              "enter",
              "write"
            ],
            "additionalProperties": false
          },
          "is_member": {
            "type": "boolean"
          },
          "has_player_seat": {
            "type": "boolean"
          },
          "can_manage": {
            "type": "boolean"
          }
        },
        "required": [
          "id",
          "game_system_id",
          "name",
          "description",
          "status",
          "created_at",
          "max_players",
          "player_count",
          "permissions",
          "is_member",
          "has_player_seat",
          "can_manage"
        ],
        "additionalProperties": false
      },
      "kind": {
        "type": "string",
        "enum": [
          "locality",
          "arena",
          "table"
        ]
      },
      "featured": {
        "type": "boolean"
      },
      "host_name": {
        "type": "string"
      }
    },
    "required": [
      "chat",
      "kind",
      "featured",
      "host_name"
    ],
    "additionalProperties": false
  },
  "SystemLobbyData": {
    "type": "object",
    "properties": {
      "can_manage": {
        "type": "boolean"
      },
      "rooms": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "chat": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "game_system_id": {
                  "type": "string"
                },
                "name": {
                  "type": "string"
                },
                "description": {
                  "type": "string",
                  "nullable": true
                },
                "status": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "max_players": {
                  "type": "number",
                  "nullable": true
                },
                "player_count": {
                  "type": "number"
                },
                "permissions": {
                  "type": "object",
                  "properties": {
                    "view": {
                      "type": "boolean"
                    },
                    "enter": {
                      "type": "boolean"
                    },
                    "write": {
                      "type": "boolean"
                    }
                  },
                  "required": [
                    "view",
                    "enter",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "is_member": {
                  "type": "boolean"
                },
                "has_player_seat": {
                  "type": "boolean"
                },
                "can_manage": {
                  "type": "boolean"
                }
              },
              "required": [
                "id",
                "game_system_id",
                "name",
                "description",
                "status",
                "created_at",
                "max_players",
                "player_count",
                "permissions",
                "is_member",
                "has_player_seat",
                "can_manage"
              ],
              "additionalProperties": false
            },
            "kind": {
              "type": "string",
              "enum": [
                "locality",
                "arena",
                "table"
              ]
            },
            "featured": {
              "type": "boolean"
            },
            "host_name": {
              "type": "string"
            }
          },
          "required": [
            "chat",
            "kind",
            "featured",
            "host_name"
          ],
          "additionalProperties": false
        }
      },
      "messages": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "character_id": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            },
            "content": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "character_id",
            "character_name",
            "content",
            "created_at"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "can_manage",
      "rooms",
      "messages"
    ],
    "additionalProperties": false
  },
  "LobbyRoomInput": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "locality",
          "arena",
          "table"
        ]
      },
      "featured": {
        "type": "boolean"
      },
      "max_players": {
        "type": "number",
        "nullable": true
      },
      "open_to_members": {
        "type": "boolean"
      }
    },
    "required": [
      "name",
      "description",
      "kind",
      "featured",
      "max_players",
      "open_to_members"
    ],
    "additionalProperties": false
  },
  "GameSystem": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "slug": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "is_active": {
        "type": "boolean"
      },
      "is_public": {
        "type": "boolean"
      },
      "cover_image_path": {
        "type": "string",
        "nullable": true
      },
      "cover_focus_x": {
        "type": "number"
      },
      "cover_focus_y": {
        "type": "number"
      },
      "tags": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "slug": {
              "type": "string"
            },
            "label": {
              "type": "string"
            }
          },
          "required": [
            "slug",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "play_mode": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "text",
            "voice"
          ]
        }
      }
    },
    "required": [
      "id",
      "slug",
      "name",
      "description"
    ],
    "additionalProperties": false
  },
  "SystemTagOption": {
    "type": "object",
    "properties": {
      "slug": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "slug",
      "label"
    ],
    "additionalProperties": false
  },
  "GameSystemPlayMode": {
    "type": "array",
    "items": {
      "type": "string",
      "enum": [
        "text",
        "voice"
      ]
    }
  },
  "UpdateGameSystemInput": {
    "type": "object",
    "properties": {
      "description": {
        "type": "string",
        "nullable": true
      },
      "name": {
        "type": "string"
      },
      "is_public": {
        "type": "boolean"
      },
      "password": {
        "type": "string"
      },
      "play_mode": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "text",
            "voice"
          ]
        }
      },
      "tags": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "cover_image_path": {
        "type": "string",
        "nullable": true
      },
      "cover_focus_x": {
        "type": "number"
      },
      "cover_focus_y": {
        "type": "number"
      }
    },
    "required": [
      "description",
      "name",
      "play_mode",
      "tags",
      "cover_image_path",
      "cover_focus_x",
      "cover_focus_y"
    ],
    "additionalProperties": false
  },
  "CreateGameSystemInput": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "definition": {
        "type": "object",
        "properties": {
          "version": {
            "type": "number",
            "enum": [
              1
            ]
          },
          "layout_mode": {
            "type": "string",
            "enum": [
              "single_page",
              "step_by_step"
            ]
          },
          "steps": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                },
                "position": {
                  "type": "number"
                },
                "components": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "label": {
                            "type": "string"
                          },
                          "required": {
                            "type": "boolean"
                          },
                          "position": {
                            "type": "number"
                          },
                          "width": {
                            "type": "string",
                            "enum": [
                              "full",
                              "half",
                              "third"
                            ]
                          },
                          "show_on_card": {
                            "type": "boolean"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "short_text"
                            ]
                          }
                        },
                        "required": [
                          "key",
                          "label",
                          "required",
                          "position",
                          "width",
                          "show_on_card",
                          "type"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "label": {
                            "type": "string"
                          },
                          "required": {
                            "type": "boolean"
                          },
                          "position": {
                            "type": "number"
                          },
                          "width": {
                            "type": "string",
                            "enum": [
                              "full",
                              "half",
                              "third"
                            ]
                          },
                          "show_on_card": {
                            "type": "boolean"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "long_text"
                            ]
                          }
                        },
                        "required": [
                          "key",
                          "label",
                          "required",
                          "position",
                          "width",
                          "show_on_card",
                          "type"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "label": {
                            "type": "string"
                          },
                          "required": {
                            "type": "boolean"
                          },
                          "position": {
                            "type": "number"
                          },
                          "width": {
                            "type": "string",
                            "enum": [
                              "full",
                              "half",
                              "third"
                            ]
                          },
                          "show_on_card": {
                            "type": "boolean"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "number"
                            ]
                          }
                        },
                        "required": [
                          "key",
                          "label",
                          "required",
                          "position",
                          "width",
                          "show_on_card",
                          "type"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "label": {
                            "type": "string"
                          },
                          "required": {
                            "type": "boolean"
                          },
                          "position": {
                            "type": "number"
                          },
                          "width": {
                            "type": "string",
                            "enum": [
                              "full",
                              "half",
                              "third"
                            ]
                          },
                          "show_on_card": {
                            "type": "boolean"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "single_select"
                            ]
                          },
                          "presentation": {
                            "type": "string",
                            "enum": [
                              "select",
                              "cards",
                              "canvas"
                            ]
                          },
                          "selection_mode": {
                            "type": "string",
                            "enum": [
                              "single",
                              "multiple"
                            ]
                          },
                          "composition_key": {
                            "type": "string"
                          },
                          "options": {
                            "type": "array",
                            "items": {
                              "type": "object",
                              "properties": {
                                "label": {
                                  "type": "string"
                                },
                                "value": {
                                  "type": "string"
                                },
                                "condition": {
                                  "type": "object",
                                  "properties": {
                                    "logic": {
                                      "type": "string",
                                      "enum": [
                                        "any",
                                        "all"
                                      ]
                                    },
                                    "rules": {
                                      "type": "array",
                                      "items": {
                                        "type": "object",
                                        "properties": {
                                          "component_key": {
                                            "type": "string"
                                          },
                                          "operator": {
                                            "type": "string",
                                            "enum": [
                                              "equals",
                                              "not_equals",
                                              "contains",
                                              "not_contains",
                                              "is_filled",
                                              "is_empty"
                                            ]
                                          },
                                          "value": {
                                            "type": "string"
                                          }
                                        },
                                        "required": [
                                          "component_key",
                                          "operator"
                                        ],
                                        "additionalProperties": false
                                      }
                                    }
                                  },
                                  "required": [
                                    "logic",
                                    "rules"
                                  ],
                                  "additionalProperties": false
                                },
                                "image_url": {
                                  "type": "string"
                                },
                                "description": {
                                  "type": "string"
                                },
                                "x": {
                                  "type": "number"
                                },
                                "y": {
                                  "type": "number"
                                },
                                "width": {
                                  "type": "number"
                                },
                                "height": {
                                  "type": "number"
                                },
                                "rotation": {
                                  "type": "number"
                                }
                              },
                              "required": [
                                "label"
                              ],
                              "additionalProperties": false
                            }
                          }
                        },
                        "required": [
                          "key",
                          "label",
                          "required",
                          "position",
                          "width",
                          "show_on_card",
                          "type",
                          "presentation",
                          "options"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "label": {
                            "type": "string"
                          },
                          "required": {
                            "type": "boolean"
                          },
                          "position": {
                            "type": "number"
                          },
                          "width": {
                            "type": "string",
                            "enum": [
                              "full",
                              "half",
                              "third"
                            ]
                          },
                          "show_on_card": {
                            "type": "boolean"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "visual_composition"
                            ]
                          },
                          "composition_key": {
                            "type": "string"
                          },
                          "condition": {
                            "type": "object",
                            "properties": {
                              "logic": {
                                "type": "string",
                                "enum": [
                                  "any",
                                  "all"
                                ]
                              },
                              "rules": {
                                "type": "array",
                                "items": {
                                  "type": "object",
                                  "properties": {
                                    "component_key": {
                                      "type": "string"
                                    },
                                    "operator": {
                                      "type": "string",
                                      "enum": [
                                        "equals",
                                        "not_equals",
                                        "contains",
                                        "not_contains",
                                        "is_filled",
                                        "is_empty"
                                      ]
                                    },
                                    "value": {
                                      "type": "string"
                                    }
                                  },
                                  "required": [
                                    "component_key",
                                    "operator"
                                  ],
                                  "additionalProperties": false
                                }
                              }
                            },
                            "required": [
                              "logic",
                              "rules"
                            ],
                            "additionalProperties": false
                          }
                        },
                        "required": [
                          "key",
                          "label",
                          "required",
                          "position",
                          "width",
                          "show_on_card",
                          "type",
                          "composition_key"
                        ],
                        "additionalProperties": false
                      }
                    ]
                  }
                },
                "elements": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "composition_key": {
                            "type": "string"
                          },
                          "x": {
                            "type": "number"
                          },
                          "y": {
                            "type": "number"
                          },
                          "width": {
                            "type": "number"
                          },
                          "height": {
                            "type": "number"
                          },
                          "rotation": {
                            "type": "number"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "text"
                            ]
                          },
                          "text": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "key",
                          "x",
                          "y",
                          "width",
                          "height",
                          "rotation",
                          "type",
                          "text"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "key": {
                            "type": "string"
                          },
                          "composition_key": {
                            "type": "string"
                          },
                          "x": {
                            "type": "number"
                          },
                          "y": {
                            "type": "number"
                          },
                          "width": {
                            "type": "number"
                          },
                          "height": {
                            "type": "number"
                          },
                          "rotation": {
                            "type": "number"
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "image"
                            ]
                          },
                          "image_url": {
                            "type": "string"
                          },
                          "description": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "key",
                          "x",
                          "y",
                          "width",
                          "height",
                          "rotation",
                          "type",
                          "image_url"
                        ],
                        "additionalProperties": false
                      }
                    ]
                  }
                }
              },
              "required": [
                "key",
                "label",
                "position",
                "components"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "version",
          "steps"
        ],
        "additionalProperties": false
      },
      "play_mode": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "text",
            "voice"
          ]
        }
      },
      "tags": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "name",
      "definition",
      "play_mode",
      "tags"
    ],
    "additionalProperties": false
  },
  "SystemRole": {
    "type": "string",
    "enum": [
      "owner",
      "mod",
      "user"
    ]
  },
  "SystemMembership": {
    "type": "object",
    "properties": {
      "game_system_id": {
        "type": "string"
      },
      "game_system_name": {
        "type": "string"
      },
      "role": {
        "type": "string",
        "enum": [
          "owner",
          "mod",
          "user"
        ]
      }
    },
    "required": [
      "game_system_id",
      "game_system_name",
      "role"
    ],
    "additionalProperties": false
  },
  "SystemMemberships": {
    "type": "object",
    "properties": {
      "is_platform_admin": {
        "type": "boolean"
      },
      "memberships": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "game_system_id": {
              "type": "string"
            },
            "game_system_name": {
              "type": "string"
            },
            "role": {
              "type": "string",
              "enum": [
                "owner",
                "mod",
                "user"
              ]
            }
          },
          "required": [
            "game_system_id",
            "game_system_name",
            "role"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "is_platform_admin",
      "memberships"
    ],
    "additionalProperties": false
  },
  "SystemMemberCharacterSearchResult": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "display_name": {
        "type": "string"
      }
    },
    "required": [
      "user_id",
      "character_name",
      "display_name"
    ],
    "additionalProperties": false
  },
  "TradeCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "owner_display_name": {
        "type": "string"
      },
      "is_mine": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "character_name",
      "owner_display_name",
      "is_mine"
    ],
    "additionalProperties": false
  },
  "TradeInventoryStack": {
    "type": "object",
    "properties": {
      "stack_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "metadata": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      }
    },
    "required": [
      "stack_id",
      "item_id",
      "item_name",
      "quantity",
      "metadata"
    ],
    "additionalProperties": false
  },
  "TradeInventoryCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "owner_display_name": {
        "type": "string"
      },
      "is_mine": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "character_name",
      "owner_display_name",
      "is_mine"
    ],
    "additionalProperties": false
  },
  "TradeOfferCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "owner_display_name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "character_name",
      "owner_display_name"
    ],
    "additionalProperties": false
  },
  "TradeOfferLine": {
    "type": "object",
    "properties": {
      "stack_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "metadata": {
        "type": "object",
        "properties": {},
        "additionalProperties": {}
      }
    },
    "required": [
      "stack_id",
      "item_id",
      "item_name",
      "quantity",
      "metadata"
    ],
    "additionalProperties": false
  },
  "TradeOfferStatus": {
    "type": "string",
    "enum": [
      "pending",
      "accepted",
      "declined",
      "cancelled",
      "countered",
      "expired",
      "invalidated"
    ]
  },
  "TradeOfferBox": {
    "type": "string",
    "enum": [
      "history",
      "incoming",
      "sent"
    ]
  },
  "TradeOffer": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "status": {
        "type": "string",
        "enum": [
          "pending",
          "accepted",
          "declined",
          "cancelled",
          "countered",
          "expired",
          "invalidated"
        ]
      },
      "created_at": {
        "type": "string"
      },
      "expires_at": {
        "type": "string"
      },
      "responded_at": {
        "type": "string",
        "nullable": true
      },
      "countered_from_offer_id": {
        "type": "string",
        "nullable": true
      },
      "sender_character": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "character_name": {
            "type": "string"
          },
          "owner_display_name": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "character_name",
          "owner_display_name"
        ],
        "additionalProperties": false
      },
      "recipient_character": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "character_name": {
            "type": "string"
          },
          "owner_display_name": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "character_name",
          "owner_display_name"
        ],
        "additionalProperties": false
      },
      "sender_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "metadata": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            }
          },
          "required": [
            "stack_id",
            "item_id",
            "item_name",
            "quantity",
            "metadata"
          ],
          "additionalProperties": false
        }
      },
      "recipient_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "metadata": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            }
          },
          "required": [
            "stack_id",
            "item_id",
            "item_name",
            "quantity",
            "metadata"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "id",
      "game_system_id",
      "status",
      "created_at",
      "expires_at",
      "responded_at",
      "countered_from_offer_id",
      "sender_character",
      "recipient_character",
      "sender_lines",
      "recipient_lines"
    ],
    "additionalProperties": false
  },
  "TradeOfferLineInput": {
    "type": "object",
    "properties": {
      "stack_id": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      }
    },
    "required": [
      "stack_id",
      "quantity"
    ],
    "additionalProperties": false
  },
  "TradeOfferInput": {
    "type": "object",
    "properties": {
      "sender_character_id": {
        "type": "string"
      },
      "recipient_character_id": {
        "type": "string"
      },
      "sender_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "stack_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "recipient_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "stack_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "sender_character_id",
      "recipient_character_id",
      "sender_lines",
      "recipient_lines"
    ],
    "additionalProperties": false
  },
  "TradeCounterOfferInput": {
    "type": "object",
    "properties": {
      "sender_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "stack_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "recipient_lines": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "stack_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "sender_lines",
      "recipient_lines"
    ],
    "additionalProperties": false
  },
  "TradeOffersResponse": {
    "type": "object",
    "properties": {
      "offers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "game_system_id": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "pending",
                "accepted",
                "declined",
                "cancelled",
                "countered",
                "expired",
                "invalidated"
              ]
            },
            "created_at": {
              "type": "string"
            },
            "expires_at": {
              "type": "string"
            },
            "responded_at": {
              "type": "string",
              "nullable": true
            },
            "countered_from_offer_id": {
              "type": "string",
              "nullable": true
            },
            "sender_character": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "character_name": {
                  "type": "string"
                },
                "owner_display_name": {
                  "type": "string"
                }
              },
              "required": [
                "id",
                "character_name",
                "owner_display_name"
              ],
              "additionalProperties": false
            },
            "recipient_character": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "character_name": {
                  "type": "string"
                },
                "owner_display_name": {
                  "type": "string"
                }
              },
              "required": [
                "id",
                "character_name",
                "owner_display_name"
              ],
              "additionalProperties": false
            },
            "sender_lines": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "stack_id": {
                    "type": "string"
                  },
                  "item_id": {
                    "type": "string"
                  },
                  "item_name": {
                    "type": "string"
                  },
                  "quantity": {
                    "type": "number"
                  },
                  "metadata": {
                    "type": "object",
                    "properties": {},
                    "additionalProperties": {}
                  }
                },
                "required": [
                  "stack_id",
                  "item_id",
                  "item_name",
                  "quantity",
                  "metadata"
                ],
                "additionalProperties": false
              }
            },
            "recipient_lines": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "stack_id": {
                    "type": "string"
                  },
                  "item_id": {
                    "type": "string"
                  },
                  "item_name": {
                    "type": "string"
                  },
                  "quantity": {
                    "type": "number"
                  },
                  "metadata": {
                    "type": "object",
                    "properties": {},
                    "additionalProperties": {}
                  }
                },
                "required": [
                  "stack_id",
                  "item_id",
                  "item_name",
                  "quantity",
                  "metadata"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "id",
            "game_system_id",
            "status",
            "created_at",
            "expires_at",
            "responded_at",
            "countered_from_offer_id",
            "sender_character",
            "recipient_character",
            "sender_lines",
            "recipient_lines"
          ],
          "additionalProperties": false
        }
      },
      "limit": {
        "type": "number"
      },
      "offset": {
        "type": "number"
      }
    },
    "required": [
      "offers",
      "limit",
      "offset"
    ],
    "additionalProperties": false
  },
  "TradeMutationResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "accepted",
          "declined",
          "cancelled",
          "created"
        ]
      },
      "offer_id": {
        "type": "string"
      },
      "countered_offer_id": {
        "type": "string"
      }
    },
    "required": [
      "status"
    ],
    "additionalProperties": false
  },
  "VoiceParticipant": {
    "type": "object",
    "properties": {
      "character_id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "character_id",
      "character_name",
      "x",
      "y"
    ],
    "additionalProperties": false
  },
  "VoiceTable": {
    "type": "object",
    "properties": {
      "chat": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "game_system_id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "description": {
            "type": "string",
            "nullable": true
          },
          "status": {
            "type": "string"
          },
          "created_at": {
            "type": "string"
          },
          "max_players": {
            "type": "number",
            "nullable": true
          },
          "player_count": {
            "type": "number"
          },
          "permissions": {
            "type": "object",
            "properties": {
              "view": {
                "type": "boolean"
              },
              "enter": {
                "type": "boolean"
              },
              "write": {
                "type": "boolean"
              }
            },
            "required": [
              "view",
              "enter",
              "write"
            ],
            "additionalProperties": false
          },
          "is_member": {
            "type": "boolean"
          },
          "has_player_seat": {
            "type": "boolean"
          },
          "can_manage": {
            "type": "boolean"
          }
        },
        "required": [
          "id",
          "game_system_id",
          "name",
          "description",
          "status",
          "created_at",
          "max_players",
          "player_count",
          "permissions",
          "is_member",
          "has_player_seat",
          "can_manage"
        ],
        "additionalProperties": false
      },
      "host_name": {
        "type": "string"
      },
      "phase": {
        "type": "string",
        "enum": [
          "waiting",
          "playing",
          "closed"
        ]
      },
      "scene": {
        "type": "string",
        "enum": [
          "ruins",
          "forest"
        ]
      },
      "scene_image_url": {
        "type": "string",
        "nullable": true
      },
      "participants": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "character_id": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            },
            "x": {
              "type": "number"
            },
            "y": {
              "type": "number"
            }
          },
          "required": [
            "character_id",
            "character_name",
            "x",
            "y"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "chat",
      "host_name",
      "phase",
      "scene",
      "scene_image_url",
      "participants"
    ],
    "additionalProperties": false
  },
  "SystemLobbyMessage": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "character_id": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      },
      "content": {
        "type": "string"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "character_id",
      "character_name",
      "content",
      "created_at"
    ],
    "additionalProperties": false
  },
  "VoiceLobbyData": {
    "type": "object",
    "properties": {
      "can_manage": {
        "type": "boolean"
      },
      "tables": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "chat": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "game_system_id": {
                  "type": "string"
                },
                "name": {
                  "type": "string"
                },
                "description": {
                  "type": "string",
                  "nullable": true
                },
                "status": {
                  "type": "string"
                },
                "created_at": {
                  "type": "string"
                },
                "max_players": {
                  "type": "number",
                  "nullable": true
                },
                "player_count": {
                  "type": "number"
                },
                "permissions": {
                  "type": "object",
                  "properties": {
                    "view": {
                      "type": "boolean"
                    },
                    "enter": {
                      "type": "boolean"
                    },
                    "write": {
                      "type": "boolean"
                    }
                  },
                  "required": [
                    "view",
                    "enter",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "is_member": {
                  "type": "boolean"
                },
                "has_player_seat": {
                  "type": "boolean"
                },
                "can_manage": {
                  "type": "boolean"
                }
              },
              "required": [
                "id",
                "game_system_id",
                "name",
                "description",
                "status",
                "created_at",
                "max_players",
                "player_count",
                "permissions",
                "is_member",
                "has_player_seat",
                "can_manage"
              ],
              "additionalProperties": false
            },
            "host_name": {
              "type": "string"
            },
            "phase": {
              "type": "string",
              "enum": [
                "waiting",
                "playing",
                "closed"
              ]
            },
            "scene": {
              "type": "string",
              "enum": [
                "ruins",
                "forest"
              ]
            },
            "scene_image_url": {
              "type": "string",
              "nullable": true
            },
            "participants": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "character_id": {
                    "type": "string"
                  },
                  "character_name": {
                    "type": "string"
                  },
                  "x": {
                    "type": "number"
                  },
                  "y": {
                    "type": "number"
                  }
                },
                "required": [
                  "character_id",
                  "character_name",
                  "x",
                  "y"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "chat",
            "host_name",
            "phase",
            "scene",
            "scene_image_url",
            "participants"
          ],
          "additionalProperties": false
        }
      },
      "messages": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "character_id": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            },
            "content": {
              "type": "string"
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "character_id",
            "character_name",
            "content",
            "created_at"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "can_manage",
      "tables",
      "messages"
    ],
    "additionalProperties": false
  },
  "VoiceTableUpdate": {
    "type": "object",
    "properties": {
      "phase": {
        "type": "string",
        "enum": [
          "waiting",
          "playing",
          "closed"
        ]
      },
      "scene": {
        "type": "string",
        "enum": [
          "ruins",
          "forest"
        ]
      },
      "scene_image_url": {
        "type": "string",
        "nullable": true
      },
      "tokens": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "character_id": {
              "type": "string"
            },
            "x": {
              "type": "number"
            },
            "y": {
              "type": "number"
            }
          },
          "required": [
            "character_id",
            "x",
            "y"
          ],
          "additionalProperties": false
        }
      }
    },
    "additionalProperties": false
  }
} as const;
