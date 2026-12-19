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
      "sheet_revision": {
        "type": "number"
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
      },
      "creation_template": {
        "type": "string"
      }
    },
    "required": [
      "character_name",
      "attributes"
    ],
    "additionalProperties": false
  },
  "CreateCharacterResult": {
    "anyOf": [
      {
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
              },
              "attributes": {
                "type": "object",
                "properties": {},
                "additionalProperties": {}
              },
              "sheet_revision": {
                "type": "number"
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
          }
        },
        "required": [
          "character"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "request_id": {
            "type": "string"
          },
          "status": {
            "type": "string",
            "enum": [
              "pending"
            ]
          }
        },
        "required": [
          "request_id",
          "status"
        ],
        "additionalProperties": false
      }
    ]
  },
  "CharacterSheetRecord": {
    "type": "object",
    "properties": {
      "game_system_id": {
        "type": "string"
      },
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
          },
          "attributes": {
            "type": "object",
            "properties": {},
            "additionalProperties": {}
          },
          "sheet_revision": {
            "type": "number"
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "number"
                            ]
                          },
                          "formula": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "number"
                                    ]
                                  },
                                  "value": {
                                    "type": "number"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "value"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "field"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "selection"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "option": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "option"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "condition"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "resource"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "resource_current",
                                      "resource_max"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "progression"
                                    ]
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "progression_level",
                                      "progression_xp"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "modifier"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "modifier",
                                      "effective"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "binary"
                                    ]
                                  },
                                  "operator": {
                                    "type": "string",
                                    "enum": [
                                      "+",
                                      "-",
                                      "*",
                                      "/",
                                      "<",
                                      "<=",
                                      ">",
                                      ">=",
                                      "==",
                                      "!=",
                                      "&&",
                                      "||"
                                    ]
                                  },
                                  "left": {
                                    "$ref": "SheetExpression#"
                                  },
                                  "right": {
                                    "$ref": "SheetExpression#"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "operator",
                                  "left",
                                  "right"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "call"
                                    ]
                                  },
                                  "name": {
                                    "type": "string",
                                    "enum": [
                                      "min",
                                      "max",
                                      "floor",
                                      "ceil",
                                      "not",
                                      "if"
                                    ]
                                  },
                                  "args": {
                                    "type": "array",
                                    "items": {
                                      "$ref": "SheetExpression#"
                                    }
                                  }
                                },
                                "required": [
                                  "kind",
                                  "name",
                                  "args"
                                ],
                                "additionalProperties": false
                              }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
          },
          "resources": {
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
                "minimum": {
                  "type": "number"
                },
                "initial": {
                  "type": "number"
                },
                "maximum": {
                  "type": "number"
                },
                "maximum_formula": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "number"
                          ]
                        },
                        "value": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "value"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "field"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "selection"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "option": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "option"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "condition"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "resource"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "resource_current",
                            "resource_max"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "progression"
                          ]
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "progression_level",
                            "progression_xp"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "modifier"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "modifier",
                            "effective"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "binary"
                          ]
                        },
                        "operator": {
                          "type": "string",
                          "enum": [
                            "+",
                            "-",
                            "*",
                            "/",
                            "<",
                            "<=",
                            ">",
                            ">=",
                            "==",
                            "!=",
                            "&&",
                            "||"
                          ]
                        },
                        "left": {
                          "$ref": "SheetExpression#"
                        },
                        "right": {
                          "$ref": "SheetExpression#"
                        }
                      },
                      "required": [
                        "kind",
                        "operator",
                        "left",
                        "right"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "call"
                          ]
                        },
                        "name": {
                          "type": "string",
                          "enum": [
                            "min",
                            "max",
                            "floor",
                            "ceil",
                            "not",
                            "if"
                          ]
                        },
                        "args": {
                          "type": "array",
                          "items": {
                            "$ref": "SheetExpression#"
                          }
                        }
                      },
                      "required": [
                        "kind",
                        "name",
                        "args"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "edit_mode": {
                  "type": "string",
                  "enum": [
                    "player",
                    "system_owner"
                  ]
                },
                "spend_amount": {
                  "type": "number"
                },
                "recovery": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "fixed"
                          ]
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "full"
                          ]
                        }
                      },
                      "required": [
                        "mode"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "rest_recovery": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "fixed"
                          ]
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "full"
                          ]
                        }
                      },
                      "required": [
                        "mode"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "required": [
                "key",
                "label",
                "minimum",
                "initial",
                "maximum",
                "edit_mode"
              ],
              "additionalProperties": false
            }
          },
          "modifiers": {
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
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "key",
                "label",
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            }
          },
          "effects": {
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
                "description": {
                  "type": "string"
                },
                "modifier": {
                  "type": "object",
                  "properties": {
                    "target_key": {
                      "type": "string"
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "target_key",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                "duration_minutes": {
                  "type": "number"
                },
                "expires_on_event": {
                  "type": "string"
                },
                "combat_duration": {
                  "type": "object",
                  "properties": {
                    "unit": {
                      "type": "string",
                      "enum": [
                        "turn",
                        "round"
                      ]
                    },
                    "count": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "unit",
                    "count"
                  ],
                  "additionalProperties": false
                },
                "activate_on": {
                  "anyOf": [
                    {
                      "type": "string",
                      "enum": [
                        "level_up"
                      ]
                    },
                    {
                      "type": "string",
                      "enum": [
                        "rest"
                      ]
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "resource_threshold"
                          ]
                        },
                        "resource_key": {
                          "type": "string"
                        },
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "event",
                        "resource_key",
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "attribute_threshold"
                          ]
                        },
                        "attribute_key": {
                          "type": "string"
                        },
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "event",
                        "attribute_key",
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "action_used"
                          ]
                        },
                        "action_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "action_key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "custom_event"
                          ]
                        },
                        "event_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "event_key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "equipment_changed"
                          ]
                        },
                        "operation": {
                          "type": "string",
                          "enum": [
                            "equip",
                            "unequip"
                          ]
                        },
                        "slot_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "operation"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "actions": {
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
                "description": {
                  "type": "string"
                },
                "resource_key": {
                  "type": "string"
                },
                "uses_per_rest": {
                  "type": "number"
                },
                "recharge_minutes": {
                  "type": "number"
                },
                "requires_target": {
                  "type": "boolean"
                },
                "roll": {
                  "type": "object",
                  "properties": {
                    "faces": {
                      "type": "number"
                    },
                    "quantity": {
                      "type": "number"
                    },
                    "modifier": {
                      "type": "number"
                    },
                    "attribute_key": {
                      "type": "string"
                    },
                    "keep": {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "highest",
                            "lowest"
                          ]
                        },
                        "count": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "count"
                      ],
                      "additionalProperties": false
                    },
                    "reroll": {
                      "type": "object",
                      "properties": {
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    "critical": {
                      "type": "object",
                      "properties": {
                        "success_at_or_above": {
                          "type": "number"
                        },
                        "failure_at_or_below": {
                          "type": "number"
                        }
                      },
                      "additionalProperties": false
                    },
                    "difficulty": {
                      "type": "number"
                    },
                    "outcome_effects": {
                      "type": "object",
                      "properties": {
                        "success": {
                          "type": "string"
                        },
                        "failure": {
                          "type": "string"
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "faces",
                    "quantity",
                    "modifier"
                  ],
                  "additionalProperties": false
                },
                "field_change": {
                  "type": "object",
                  "properties": {
                    "key": {
                      "type": "string"
                    },
                    "delta": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "key",
                    "delta"
                  ],
                  "additionalProperties": false
                },
                "prerequisites": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "level"
                            ]
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "attribute"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "choice"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "value"
                        ],
                        "additionalProperties": false
                      }
                    ]
                  }
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "abilities": {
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
                "description": {
                  "type": "string"
                },
                "action_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "grant_on_creation": {
                  "type": "boolean"
                },
                "prerequisites": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "level"
                            ]
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "attribute"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "choice"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "value"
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
                "action_keys"
              ],
              "additionalProperties": false
            }
          },
          "equipment_slots": {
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
                "category_ids": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "equipment_sets": {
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
                "pieces": {
                  "type": "number"
                },
                "modifiers": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "target_key": {
                        "type": "string"
                      },
                      "amount": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "target_key",
                      "amount"
                    ],
                    "additionalProperties": false
                  }
                },
                "ability_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "effect_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "key",
                "label",
                "pieces"
              ],
              "additionalProperties": false
            }
          },
          "rule_events": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "creation": {
            "type": "object",
            "properties": {
              "budgets": {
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
                    "points": {
                      "type": "number"
                    },
                    "fields": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          },
                          "maximum": {
                            "type": "number"
                          },
                          "costs": {
                            "type": "array",
                            "items": {
                              "type": "number"
                            }
                          }
                        },
                        "required": [
                          "field_key",
                          "minimum",
                          "maximum"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "key",
                    "label",
                    "points",
                    "fields"
                  ],
                  "additionalProperties": false
                }
              },
              "groups": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "field_key": {
                      "type": "string"
                    },
                    "minimum": {
                      "type": "number"
                    },
                    "maximum": {
                      "type": "number"
                    },
                    "options": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "value": {
                            "type": "string"
                          },
                          "prerequisites": {
                            "type": "array",
                            "items": {
                              "anyOf": [
                                {
                                  "type": "object",
                                  "properties": {
                                    "kind": {
                                      "type": "string",
                                      "enum": [
                                        "attribute"
                                      ]
                                    },
                                    "field_key": {
                                      "type": "string"
                                    },
                                    "minimum": {
                                      "type": "number"
                                    }
                                  },
                                  "required": [
                                    "kind",
                                    "field_key",
                                    "minimum"
                                  ],
                                  "additionalProperties": false
                                },
                                {
                                  "type": "object",
                                  "properties": {
                                    "kind": {
                                      "type": "string",
                                      "enum": [
                                        "choice"
                                      ]
                                    },
                                    "field_key": {
                                      "type": "string"
                                    },
                                    "value": {
                                      "type": "string"
                                    }
                                  },
                                  "required": [
                                    "kind",
                                    "field_key",
                                    "value"
                                  ],
                                  "additionalProperties": false
                                }
                              ]
                            }
                          },
                          "grants": {
                            "type": "object",
                            "properties": {
                              "items": {
                                "type": "array",
                                "items": {
                                  "type": "object",
                                  "properties": {
                                    "item_id": {
                                      "type": "string"
                                    },
                                    "quantity": {
                                      "type": "number"
                                    }
                                  },
                                  "required": [
                                    "item_id",
                                    "quantity"
                                  ],
                                  "additionalProperties": false
                                }
                              },
                              "ability_keys": {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              },
                              "effect_keys": {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            },
                            "additionalProperties": false
                          }
                        },
                        "required": [
                          "value"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "field_key",
                    "minimum",
                    "maximum"
                  ],
                  "additionalProperties": false
                }
              },
              "templates": {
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
                    "values": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      }
                    },
                    "grants": {
                      "type": "object",
                      "properties": {
                        "items": {
                          "type": "array",
                          "items": {
                            "type": "object",
                            "properties": {
                              "item_id": {
                                "type": "string"
                              },
                              "quantity": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "item_id",
                              "quantity"
                            ],
                            "additionalProperties": false
                          }
                        },
                        "ability_keys": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        },
                        "effect_keys": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "key",
                    "label",
                    "values"
                  ],
                  "additionalProperties": false
                }
              },
              "requires_approval": {
                "type": "boolean"
              }
            },
            "additionalProperties": false
          },
          "milestones": {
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
                "level": {
                  "type": "number"
                },
                "requires_approval": {
                  "type": "boolean"
                },
                "after": {
                  "type": "object",
                  "properties": {
                    "milestone_key": {
                      "type": "string"
                    },
                    "choice_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "milestone_key",
                    "choice_key"
                  ],
                  "additionalProperties": false
                },
                "choices": {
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
                      "attributes": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": {
                          "type": "number"
                        }
                      },
                      "resources": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": {
                          "type": "number"
                        }
                      },
                      "ability_keys": {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      }
                    },
                    "required": [
                      "key",
                      "label"
                    ],
                    "additionalProperties": false
                  }
                }
              },
              "required": [
                "key",
                "label",
                "choices"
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
      "can_manage": {
        "type": "boolean"
      }
    },
    "required": [
      "game_system_id",
      "character",
      "definition",
      "can_manage"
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
  "CommunityPoll": {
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
      "state": {
        "type": "string",
        "enum": [
          "draft",
          "open",
          "closed"
        ]
      },
      "revision": {
        "type": "number"
      },
      "created_at": {
        "type": "string"
      },
      "opened_at": {
        "type": "string",
        "nullable": true
      },
      "closed_at": {
        "type": "string",
        "nullable": true
      },
      "own_choice": {
        "type": "number",
        "nullable": true
      },
      "own_vote_revision": {
        "type": "number"
      },
      "total_votes": {
        "type": "number",
        "nullable": true
      },
      "options": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "index": {
              "type": "number"
            },
            "label": {
              "type": "string"
            },
            "count": {
              "type": "number",
              "nullable": true
            }
          },
          "required": [
            "index",
            "label",
            "count"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "id",
      "game_system_id",
      "title",
      "description",
      "state",
      "revision",
      "created_at",
      "opened_at",
      "closed_at",
      "own_choice",
      "own_vote_revision",
      "total_votes",
      "options"
    ],
    "additionalProperties": false
  },
  "PollSave": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "options": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "title",
      "description",
      "options",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "PollVote": {
    "type": "object",
    "properties": {
      "option": {
        "type": "number"
      },
      "expected_revision": {
        "type": "number"
      },
      "expected_vote_revision": {
        "type": "number"
      },
      "idempotency_key": {
        "type": "string"
      }
    },
    "required": [
      "option",
      "expected_revision",
      "expected_vote_revision",
      "idempotency_key"
    ],
    "additionalProperties": false
  },
  "PollsResult": {
    "type": "object",
    "properties": {
      "polls": {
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
            "title": {
              "type": "string"
            },
            "description": {
              "type": "string",
              "nullable": true
            },
            "state": {
              "type": "string",
              "enum": [
                "draft",
                "open",
                "closed"
              ]
            },
            "revision": {
              "type": "number"
            },
            "created_at": {
              "type": "string"
            },
            "opened_at": {
              "type": "string",
              "nullable": true
            },
            "closed_at": {
              "type": "string",
              "nullable": true
            },
            "own_choice": {
              "type": "number",
              "nullable": true
            },
            "own_vote_revision": {
              "type": "number"
            },
            "total_votes": {
              "type": "number",
              "nullable": true
            },
            "options": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "index": {
                    "type": "number"
                  },
                  "label": {
                    "type": "string"
                  },
                  "count": {
                    "type": "number",
                    "nullable": true
                  }
                },
                "required": [
                  "index",
                  "label",
                  "count"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "id",
            "game_system_id",
            "title",
            "description",
            "state",
            "revision",
            "created_at",
            "opened_at",
            "closed_at",
            "own_choice",
            "own_vote_revision",
            "total_votes",
            "options"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "polls",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "CommunitySuggestion": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "author_user_id": {
        "type": "string"
      },
      "can_edit": {
        "type": "boolean"
      },
      "author_name": {
        "type": "string",
        "nullable": true
      },
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      },
      "status": {
        "type": "string",
        "enum": [
          "rejected",
          "open",
          "closed",
          "under_review",
          "accepted"
        ]
      },
      "response": {
        "type": "string",
        "nullable": true
      },
      "revision": {
        "type": "number"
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
      "author_user_id",
      "can_edit",
      "author_name",
      "title",
      "body",
      "status",
      "response",
      "revision",
      "created_at",
      "updated_at"
    ],
    "additionalProperties": false
  },
  "SuggestionSave": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      },
      "expected_revision": {
        "type": "number"
      },
      "idempotency_key": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "body",
      "expected_revision",
      "idempotency_key"
    ],
    "additionalProperties": false
  },
  "SuggestionResponse": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "rejected",
          "open",
          "closed",
          "under_review",
          "accepted"
        ]
      },
      "response": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "response",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "SuggestionsResult": {
    "type": "object",
    "properties": {
      "suggestions": {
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
            "author_user_id": {
              "type": "string"
            },
            "can_edit": {
              "type": "boolean"
            },
            "author_name": {
              "type": "string",
              "nullable": true
            },
            "title": {
              "type": "string"
            },
            "body": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "rejected",
                "open",
                "closed",
                "under_review",
                "accepted"
              ]
            },
            "response": {
              "type": "string",
              "nullable": true
            },
            "revision": {
              "type": "number"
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
            "author_user_id",
            "can_edit",
            "author_name",
            "title",
            "body",
            "status",
            "response",
            "revision",
            "created_at",
            "updated_at"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "suggestions",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "SuggestionHistory": {
    "type": "object",
    "properties": {
      "history": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "revision": {
              "type": "number"
            },
            "action": {
              "type": "string"
            },
            "occurred_at": {
              "type": "string"
            },
            "suggestion": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "game_system_id": {
                  "type": "string"
                },
                "author_user_id": {
                  "type": "string"
                },
                "can_edit": {
                  "type": "boolean"
                },
                "author_name": {
                  "type": "string",
                  "nullable": true
                },
                "title": {
                  "type": "string"
                },
                "body": {
                  "type": "string"
                },
                "status": {
                  "type": "string",
                  "enum": [
                    "rejected",
                    "open",
                    "closed",
                    "under_review",
                    "accepted"
                  ]
                },
                "response": {
                  "type": "string",
                  "nullable": true
                },
                "revision": {
                  "type": "number"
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
                "author_user_id",
                "can_edit",
                "author_name",
                "title",
                "body",
                "status",
                "response",
                "revision",
                "created_at",
                "updated_at"
              ],
              "additionalProperties": false
            }
          },
          "required": [
            "revision",
            "action",
            "occurred_at",
            "suggestion"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "history",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "Admission": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "user_id": {
        "type": "string"
      },
      "user_name": {
        "type": "string",
        "nullable": true
      },
      "message": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "enum": [
          "pending",
          "approved",
          "rejected",
          "cancelled"
        ]
      },
      "response": {
        "type": "string",
        "nullable": true
      },
      "revision": {
        "type": "number"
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
      "user_id",
      "user_name",
      "message",
      "status",
      "response",
      "revision",
      "created_at",
      "updated_at"
    ],
    "additionalProperties": false
  },
  "AdmissionsResult": {
    "type": "object",
    "properties": {
      "requests": {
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
            "user_id": {
              "type": "string"
            },
            "user_name": {
              "type": "string",
              "nullable": true
            },
            "message": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "enum": [
                "pending",
                "approved",
                "rejected",
                "cancelled"
              ]
            },
            "response": {
              "type": "string",
              "nullable": true
            },
            "revision": {
              "type": "number"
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
            "user_id",
            "user_name",
            "message",
            "status",
            "response",
            "revision",
            "created_at",
            "updated_at"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "requests",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "AdmissionDecision": {
    "type": "object",
    "properties": {
      "decision": {
        "type": "string",
        "enum": [
          "approve",
          "reject"
        ]
      },
      "response": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "idempotency_key": {
        "type": "string"
      }
    },
    "required": [
      "decision",
      "response",
      "expected_revision",
      "idempotency_key"
    ],
    "additionalProperties": false
  },
  "CommunityKind": {
    "type": "string",
    "enum": [
      "mural",
      "rules",
      "journal",
      "chronicle"
    ]
  },
  "CommunityPost": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "game_system_id": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "mural",
          "rules",
          "journal",
          "chronicle"
        ]
      },
      "state": {
        "type": "string",
        "enum": [
          "archived",
          "draft",
          "published"
        ]
      },
      "revision": {
        "type": "number"
      },
      "draft": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string"
          },
          "body": {
            "type": "string"
          },
          "event_id": {
            "type": "string",
            "nullable": true
          },
          "location_id": {
            "type": "string",
            "nullable": true
          },
          "occurred_at": {
            "type": "string",
            "nullable": true
          },
          "location_name": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "title",
          "body",
          "event_id",
          "location_id",
          "occurred_at"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "published": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string"
          },
          "body": {
            "type": "string"
          },
          "event_id": {
            "type": "string",
            "nullable": true
          },
          "location_id": {
            "type": "string",
            "nullable": true
          },
          "occurred_at": {
            "type": "string",
            "nullable": true
          },
          "location_name": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "title",
          "body",
          "event_id",
          "location_id",
          "occurred_at"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "pinned": {
        "type": "boolean"
      },
      "published_at": {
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
      "kind",
      "state",
      "revision",
      "draft",
      "published",
      "pinned",
      "published_at",
      "created_at",
      "updated_at"
    ],
    "additionalProperties": false
  },
  "CommunityContent": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      },
      "event_id": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "occurred_at": {
        "type": "string",
        "nullable": true
      },
      "location_name": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "title",
      "body",
      "event_id",
      "location_id",
      "occurred_at"
    ],
    "additionalProperties": false
  },
  "CommunitySave": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "body": {
        "type": "string"
      },
      "event_id": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "occurred_at": {
        "type": "string",
        "nullable": true
      },
      "kind": {
        "type": "string",
        "enum": [
          "mural",
          "rules",
          "journal",
          "chronicle"
        ]
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "title",
      "body",
      "event_id",
      "location_id",
      "occurred_at",
      "kind",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CommunityPosts": {
    "type": "object",
    "properties": {
      "posts": {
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
            "kind": {
              "type": "string",
              "enum": [
                "mural",
                "rules",
                "journal",
                "chronicle"
              ]
            },
            "state": {
              "type": "string",
              "enum": [
                "archived",
                "draft",
                "published"
              ]
            },
            "revision": {
              "type": "number"
            },
            "draft": {
              "type": "object",
              "properties": {
                "title": {
                  "type": "string"
                },
                "body": {
                  "type": "string"
                },
                "event_id": {
                  "type": "string",
                  "nullable": true
                },
                "location_id": {
                  "type": "string",
                  "nullable": true
                },
                "occurred_at": {
                  "type": "string",
                  "nullable": true
                },
                "location_name": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "title",
                "body",
                "event_id",
                "location_id",
                "occurred_at"
              ],
              "additionalProperties": false,
              "nullable": true
            },
            "published": {
              "type": "object",
              "properties": {
                "title": {
                  "type": "string"
                },
                "body": {
                  "type": "string"
                },
                "event_id": {
                  "type": "string",
                  "nullable": true
                },
                "location_id": {
                  "type": "string",
                  "nullable": true
                },
                "occurred_at": {
                  "type": "string",
                  "nullable": true
                },
                "location_name": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "title",
                "body",
                "event_id",
                "location_id",
                "occurred_at"
              ],
              "additionalProperties": false,
              "nullable": true
            },
            "pinned": {
              "type": "boolean"
            },
            "published_at": {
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
            "kind",
            "state",
            "revision",
            "draft",
            "published",
            "pinned",
            "published_at",
            "created_at",
            "updated_at"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "posts",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "CommunityHistory": {
    "type": "object",
    "properties": {
      "history": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "revision": {
              "type": "number"
            },
            "action": {
              "type": "string"
            },
            "occurred_at": {
              "type": "string"
            },
            "snapshot": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "game_system_id": {
                  "type": "string"
                },
                "kind": {
                  "type": "string",
                  "enum": [
                    "mural",
                    "rules",
                    "journal",
                    "chronicle"
                  ]
                },
                "state": {
                  "type": "string",
                  "enum": [
                    "archived",
                    "draft",
                    "published"
                  ]
                },
                "revision": {
                  "type": "number"
                },
                "draft": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "body": {
                      "type": "string"
                    },
                    "event_id": {
                      "type": "string",
                      "nullable": true
                    },
                    "location_id": {
                      "type": "string",
                      "nullable": true
                    },
                    "occurred_at": {
                      "type": "string",
                      "nullable": true
                    },
                    "location_name": {
                      "type": "string",
                      "nullable": true
                    }
                  },
                  "required": [
                    "title",
                    "body",
                    "event_id",
                    "location_id",
                    "occurred_at"
                  ],
                  "additionalProperties": false,
                  "nullable": true
                },
                "published": {
                  "type": "object",
                  "properties": {
                    "title": {
                      "type": "string"
                    },
                    "body": {
                      "type": "string"
                    },
                    "event_id": {
                      "type": "string",
                      "nullable": true
                    },
                    "location_id": {
                      "type": "string",
                      "nullable": true
                    },
                    "occurred_at": {
                      "type": "string",
                      "nullable": true
                    },
                    "location_name": {
                      "type": "string",
                      "nullable": true
                    }
                  },
                  "required": [
                    "title",
                    "body",
                    "event_id",
                    "location_id",
                    "occurred_at"
                  ],
                  "additionalProperties": false,
                  "nullable": true
                },
                "pinned": {
                  "type": "boolean"
                },
                "published_at": {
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
                "kind",
                "state",
                "revision",
                "draft",
                "published",
                "pinned",
                "published_at",
                "created_at",
                "updated_at"
              ],
              "additionalProperties": false
            }
          },
          "required": [
            "revision",
            "action",
            "occurred_at",
            "snapshot"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "history",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "CommunityListQuery": {
    "type": "object",
    "properties": {
      "page": {},
      "page_size": {},
      "kind": {
        "type": "string",
        "enum": [
          "mural",
          "rules",
          "journal",
          "chronicle",
          "timeline"
        ]
      },
      "event_id": {
        "type": "string"
      },
      "location_id": {
        "type": "string"
      },
      "state": {
        "type": "string",
        "enum": [
          "archived",
          "all",
          "draft",
          "published"
        ]
      }
    },
    "additionalProperties": false
  },
  "CreationGrant": {
    "type": "object",
    "properties": {
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "item_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "item_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "ability_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "effect_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "additionalProperties": false
  },
  "CreationBudget": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "points": {
        "type": "number"
      },
      "fields": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "field_key": {
              "type": "string"
            },
            "minimum": {
              "type": "number"
            },
            "maximum": {
              "type": "number"
            },
            "costs": {
              "type": "array",
              "items": {
                "type": "number"
              }
            }
          },
          "required": [
            "field_key",
            "minimum",
            "maximum"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "key",
      "label",
      "points",
      "fields"
    ],
    "additionalProperties": false
  },
  "CreationChoiceGroup": {
    "type": "object",
    "properties": {
      "field_key": {
        "type": "string"
      },
      "minimum": {
        "type": "number"
      },
      "maximum": {
        "type": "number"
      },
      "options": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "value": {
              "type": "string"
            },
            "prerequisites": {
              "type": "array",
              "items": {
                "anyOf": [
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "attribute"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "minimum": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "minimum"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "choice"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "value": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "value"
                    ],
                    "additionalProperties": false
                  }
                ]
              }
            },
            "grants": {
              "type": "object",
              "properties": {
                "items": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "item_id": {
                        "type": "string"
                      },
                      "quantity": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "item_id",
                      "quantity"
                    ],
                    "additionalProperties": false
                  }
                },
                "ability_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "effect_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "additionalProperties": false
            }
          },
          "required": [
            "value"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "field_key",
      "minimum",
      "maximum"
    ],
    "additionalProperties": false
  },
  "CreationTemplate": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "values": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "number"
            },
            {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          ]
        }
      },
      "grants": {
        "type": "object",
        "properties": {
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "item_id": {
                  "type": "string"
                },
                "quantity": {
                  "type": "number"
                }
              },
              "required": [
                "item_id",
                "quantity"
              ],
              "additionalProperties": false
            }
          },
          "ability_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effect_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "additionalProperties": false
      }
    },
    "required": [
      "key",
      "label",
      "values"
    ],
    "additionalProperties": false
  },
  "SheetCreation": {
    "type": "object",
    "properties": {
      "budgets": {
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
            "points": {
              "type": "number"
            },
            "fields": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "field_key": {
                    "type": "string"
                  },
                  "minimum": {
                    "type": "number"
                  },
                  "maximum": {
                    "type": "number"
                  },
                  "costs": {
                    "type": "array",
                    "items": {
                      "type": "number"
                    }
                  }
                },
                "required": [
                  "field_key",
                  "minimum",
                  "maximum"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "key",
            "label",
            "points",
            "fields"
          ],
          "additionalProperties": false
        }
      },
      "groups": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "field_key": {
              "type": "string"
            },
            "minimum": {
              "type": "number"
            },
            "maximum": {
              "type": "number"
            },
            "options": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "value": {
                    "type": "string"
                  },
                  "prerequisites": {
                    "type": "array",
                    "items": {
                      "anyOf": [
                        {
                          "type": "object",
                          "properties": {
                            "kind": {
                              "type": "string",
                              "enum": [
                                "attribute"
                              ]
                            },
                            "field_key": {
                              "type": "string"
                            },
                            "minimum": {
                              "type": "number"
                            }
                          },
                          "required": [
                            "kind",
                            "field_key",
                            "minimum"
                          ],
                          "additionalProperties": false
                        },
                        {
                          "type": "object",
                          "properties": {
                            "kind": {
                              "type": "string",
                              "enum": [
                                "choice"
                              ]
                            },
                            "field_key": {
                              "type": "string"
                            },
                            "value": {
                              "type": "string"
                            }
                          },
                          "required": [
                            "kind",
                            "field_key",
                            "value"
                          ],
                          "additionalProperties": false
                        }
                      ]
                    }
                  },
                  "grants": {
                    "type": "object",
                    "properties": {
                      "items": {
                        "type": "array",
                        "items": {
                          "type": "object",
                          "properties": {
                            "item_id": {
                              "type": "string"
                            },
                            "quantity": {
                              "type": "number"
                            }
                          },
                          "required": [
                            "item_id",
                            "quantity"
                          ],
                          "additionalProperties": false
                        }
                      },
                      "ability_keys": {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      },
                      "effect_keys": {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      }
                    },
                    "additionalProperties": false
                  }
                },
                "required": [
                  "value"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "field_key",
            "minimum",
            "maximum"
          ],
          "additionalProperties": false
        }
      },
      "templates": {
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
            "values": {
              "type": "object",
              "properties": {},
              "additionalProperties": {
                "anyOf": [
                  {
                    "type": "string"
                  },
                  {
                    "type": "number"
                  },
                  {
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  }
                ]
              }
            },
            "grants": {
              "type": "object",
              "properties": {
                "items": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "item_id": {
                        "type": "string"
                      },
                      "quantity": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "item_id",
                      "quantity"
                    ],
                    "additionalProperties": false
                  }
                },
                "ability_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "effect_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "additionalProperties": false
            }
          },
          "required": [
            "key",
            "label",
            "values"
          ],
          "additionalProperties": false
        }
      },
      "requires_approval": {
        "type": "boolean"
      }
    },
    "additionalProperties": false
  },
  "CreationRequest": {
    "type": "object",
    "properties": {
      "id": {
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
          "pending",
          "approved",
          "rejected"
        ]
      }
    },
    "required": [
      "id",
      "character_name",
      "attributes",
      "status"
    ],
    "additionalProperties": false
  },
  "CreationRequests": {
    "type": "object",
    "properties": {
      "can_review": {
        "type": "boolean"
      },
      "requests": {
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
            "attributes": {
              "type": "object",
              "properties": {},
              "additionalProperties": {}
            },
            "status": {
              "type": "string",
              "enum": [
                "pending",
                "approved",
                "rejected"
              ]
            }
          },
          "required": [
            "id",
            "character_name",
            "attributes",
            "status"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "can_review",
      "requests"
    ],
    "additionalProperties": false
  },
  "SystemCurrency": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "code": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "symbol": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "precision": {
        "type": "number"
      },
      "active": {
        "type": "boolean"
      },
      "revision": {
        "type": "number"
      },
      "balance": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "code",
      "name",
      "symbol",
      "image_url",
      "precision",
      "active",
      "revision",
      "balance"
    ],
    "additionalProperties": false
  },
  "CurrencyRate": {
    "type": "object",
    "properties": {
      "from_currency_id": {
        "type": "string"
      },
      "to_currency_id": {
        "type": "string"
      },
      "rate": {
        "type": "string"
      },
      "active": {
        "type": "boolean"
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "from_currency_id",
      "to_currency_id",
      "rate",
      "active",
      "revision"
    ],
    "additionalProperties": false
  },
  "CurrencyHistoryEntry": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "currency_id": {
        "type": "string"
      },
      "amount": {
        "type": "string"
      },
      "balance_after": {
        "type": "string"
      },
      "source_type": {
        "type": "string"
      },
      "source_id": {
        "type": "string"
      },
      "currency_name_snapshot": {
        "type": "string"
      },
      "item_name_snapshot": {
        "type": "string",
        "nullable": true
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "currency_id",
      "amount",
      "balance_after",
      "source_type",
      "source_id",
      "currency_name_snapshot",
      "item_name_snapshot",
      "created_at"
    ],
    "additionalProperties": false
  },
  "SystemCurrencyWallet": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "currencies": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "code": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "symbol": {
              "type": "string"
            },
            "image_url": {
              "type": "string",
              "nullable": true
            },
            "precision": {
              "type": "number"
            },
            "active": {
              "type": "boolean"
            },
            "revision": {
              "type": "number"
            },
            "balance": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "id",
            "code",
            "name",
            "symbol",
            "image_url",
            "precision",
            "active",
            "revision",
            "balance"
          ],
          "additionalProperties": false
        }
      },
      "rates": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "from_currency_id": {
              "type": "string"
            },
            "to_currency_id": {
              "type": "string"
            },
            "rate": {
              "type": "string"
            },
            "active": {
              "type": "boolean"
            },
            "revision": {
              "type": "number"
            }
          },
          "required": [
            "from_currency_id",
            "to_currency_id",
            "rate",
            "active",
            "revision"
          ],
          "additionalProperties": false
        }
      },
      "entries": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "currency_id": {
              "type": "string"
            },
            "amount": {
              "type": "string"
            },
            "balance_after": {
              "type": "string"
            },
            "source_type": {
              "type": "string"
            },
            "source_id": {
              "type": "string"
            },
            "currency_name_snapshot": {
              "type": "string"
            },
            "item_name_snapshot": {
              "type": "string",
              "nullable": true
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "currency_id",
            "amount",
            "balance_after",
            "source_type",
            "source_id",
            "currency_name_snapshot",
            "item_name_snapshot",
            "created_at"
          ],
          "additionalProperties": false
        }
      },
      "has_more": {
        "type": "boolean"
      }
    },
    "required": [
      "status",
      "currencies",
      "rates",
      "entries",
      "has_more"
    ],
    "additionalProperties": false
  },
  "SystemCurrencyInput": {
    "type": "object",
    "properties": {
      "code": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "symbol": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "precision": {
        "type": "number"
      },
      "active": {
        "type": "boolean"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "code",
      "name",
      "symbol",
      "image_url",
      "precision",
      "active",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CurrencyRateInput": {
    "type": "object",
    "properties": {
      "from_currency_id": {
        "type": "string"
      },
      "to_currency_id": {
        "type": "string"
      },
      "rate": {
        "type": "string"
      },
      "active": {
        "type": "boolean"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "from_currency_id",
      "to_currency_id",
      "rate",
      "active",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CurrencyExchangeInput": {
    "type": "object",
    "properties": {
      "request_id": {
        "type": "string"
      },
      "from_currency_id": {
        "type": "string"
      },
      "to_currency_id": {
        "type": "string"
      },
      "amount": {
        "type": "string"
      },
      "rate_revision": {
        "type": "number"
      }
    },
    "required": [
      "request_id",
      "from_currency_id",
      "to_currency_id",
      "amount",
      "rate_revision"
    ],
    "additionalProperties": false
  },
  "CurrencyConfigurationResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "revision"
    ],
    "additionalProperties": false
  },
  "CurrencyExchangeReceipt": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "exchanged"
        ]
      },
      "exchange_id": {
        "type": "string"
      },
      "debited": {
        "type": "string"
      },
      "credited": {
        "type": "string"
      },
      "from_balance": {
        "type": "string"
      },
      "to_balance": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "exchange_id",
      "debited",
      "credited",
      "from_balance",
      "to_balance"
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
        "type": "string",
        "nullable": true
      },
      "item_name": {
        "type": "string",
        "nullable": true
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
        "type": "string",
        "nullable": true
      },
      "item_name_snapshot": {
        "type": "string",
        "nullable": true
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
            "type": "string",
            "nullable": true
          },
          "item_name": {
            "type": "string",
            "nullable": true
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
            "type": "string",
            "nullable": true
          },
          "item_name_snapshot": {
            "type": "string",
            "nullable": true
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
                "type": "string",
                "nullable": true
              },
              "item_name": {
                "type": "string",
                "nullable": true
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
                "type": "string",
                "nullable": true
              },
              "item_name_snapshot": {
                "type": "string",
                "nullable": true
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
              "type": "string",
              "nullable": true
            },
            "item_name": {
              "type": "string",
              "nullable": true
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
              "type": "string",
              "nullable": true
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
        "type": "string",
        "nullable": true
      },
      "item_name": {
        "type": "string",
        "nullable": true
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
  "RoomEncounterCommand": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "start"
            ]
          },
          "title": {
            "type": "string"
          }
        },
        "required": [
          "action",
          "title"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "pause",
              "resume",
              "end"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "add_participant",
              "remove_participant"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "character_id": {
            "type": "string"
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "character_id"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "configure_combat"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "mode": {
            "type": "string",
            "enum": [
              "free",
              "rounds",
              "turns"
            ]
          },
          "initiative": {
            "type": "string",
            "enum": [
              "none",
              "fixed",
              "variable"
            ]
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "mode",
          "initiative"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "set_initiative"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "character_id": {
            "type": "string"
          },
          "score": {
            "type": "number",
            "nullable": true
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "character_id",
          "score"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "move_participant"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "character_id": {
            "type": "string"
          },
          "direction": {
            "type": "string",
            "enum": [
              "up",
              "down"
            ]
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "character_id",
          "direction"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "advance_combat"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "request_id": {
            "type": "string"
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "request_id"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "spawn_entities"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "template_id": {
            "type": "string"
          },
          "count": {
            "type": "number"
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "template_id",
          "count"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "duplicate_entity",
              "archive_entity"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "entity_id": {
            "type": "string"
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "entity_id"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "action": {
            "type": "string",
            "enum": [
              "update_entity"
            ]
          },
          "encounter_id": {
            "type": "string"
          },
          "expected_revision": {
            "type": "number"
          },
          "entity_id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "profile": {
            "type": "object",
            "properties": {
              "attributes": {
                "type": "object",
                "properties": {},
                "additionalProperties": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                }
              },
              "resources": {
                "type": "object",
                "properties": {},
                "additionalProperties": {
                  "type": "number"
                }
              },
              "inventory": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "item_id": {
                      "type": "string"
                    },
                    "quantity": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "item_id",
                    "quantity"
                  ],
                  "additionalProperties": false
                }
              },
              "abilities": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "effects": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "rewards": {
                "type": "object",
                "properties": {
                  "xp": {
                    "type": "number"
                  },
                  "currency": {
                    "type": "number"
                  },
                  "items": {
                    "type": "array",
                    "items": {
                      "type": "object",
                      "properties": {
                        "item_id": {
                          "type": "string"
                        },
                        "quantity": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "item_id",
                        "quantity"
                      ],
                      "additionalProperties": false
                    }
                  }
                },
                "additionalProperties": false
              }
            },
            "additionalProperties": false
          },
          "initiative": {
            "type": "number",
            "nullable": true
          }
        },
        "required": [
          "action",
          "encounter_id",
          "expected_revision",
          "entity_id",
          "name",
          "profile",
          "initiative"
        ],
        "additionalProperties": false
      }
    ]
  },
  "EncounterEntity": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "npc",
          "creature"
        ]
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "kind",
      "name",
      "description",
      "image_url"
    ],
    "additionalProperties": false
  },
  "ManagedEncounterEntity": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "npc",
          "creature"
        ]
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "template_id": {
        "type": "string"
      },
      "template_revision": {
        "type": "number"
      },
      "sheet_publication_id": {
        "type": "string"
      },
      "private_notes": {
        "type": "string"
      },
      "visibility": {
        "type": "string",
        "enum": [
          "master",
          "members"
        ]
      },
      "profile": {
        "type": "object",
        "properties": {
          "attributes": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "number"
                },
                {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              ]
            }
          },
          "resources": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "type": "number"
            }
          },
          "inventory": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "item_id": {
                  "type": "string"
                },
                "quantity": {
                  "type": "number"
                }
              },
              "required": [
                "item_id",
                "quantity"
              ],
              "additionalProperties": false
            }
          },
          "abilities": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effects": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "rewards": {
            "type": "object",
            "properties": {
              "xp": {
                "type": "number"
              },
              "currency": {
                "type": "number"
              },
              "items": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "item_id": {
                      "type": "string"
                    },
                    "quantity": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "item_id",
                    "quantity"
                  ],
                  "additionalProperties": false
                }
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      },
      "state": {
        "type": "object",
        "properties": {
          "attributes": {
            "type": "object",
            "properties": {},
            "additionalProperties": {}
          },
          "resources": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "type": "object",
              "properties": {
                "current": {
                  "type": "number"
                },
                "maximum": {
                  "type": "number"
                }
              },
              "required": [
                "current",
                "maximum"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "attributes",
          "resources"
        ],
        "additionalProperties": false
      },
      "initiative": {
        "type": "number",
        "nullable": true
      },
      "archived": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "kind",
      "name",
      "description",
      "image_url",
      "template_id",
      "template_revision",
      "sheet_publication_id",
      "private_notes",
      "visibility",
      "profile",
      "state",
      "initiative",
      "archived"
    ],
    "additionalProperties": false
  },
  "RoomEncounterState": {
    "type": "object",
    "properties": {
      "can_manage": {
        "type": "boolean"
      },
      "room_open": {
        "type": "boolean"
      },
      "candidates": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "character_id": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            }
          },
          "required": [
            "character_id",
            "character_name"
          ],
          "additionalProperties": false
        }
      },
      "entity_models": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "kind": {
              "type": "string",
              "enum": [
                "npc",
                "creature"
              ]
            },
            "name": {
              "type": "string"
            },
            "id": {
              "type": "string"
            }
          },
          "required": [
            "kind",
            "name",
            "id"
          ],
          "additionalProperties": false
        }
      },
      "encounter": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "status": {
            "type": "string",
            "enum": [
              "active",
              "paused",
              "ended"
            ]
          },
          "revision": {
            "type": "number"
          },
          "started_at": {
            "type": "string"
          },
          "ended_at": {
            "type": "string",
            "nullable": true
          },
          "active_entity": {
            "type": "string",
            "nullable": true
          },
          "entities": {
            "type": "array",
            "items": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "id": {
                      "type": "string"
                    },
                    "kind": {
                      "type": "string",
                      "enum": [
                        "npc",
                        "creature"
                      ]
                    },
                    "name": {
                      "type": "string"
                    },
                    "description": {
                      "type": "string"
                    },
                    "image_url": {
                      "type": "string",
                      "nullable": true
                    }
                  },
                  "required": [
                    "id",
                    "kind",
                    "name",
                    "description",
                    "image_url"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "id": {
                      "type": "string"
                    },
                    "kind": {
                      "type": "string",
                      "enum": [
                        "npc",
                        "creature"
                      ]
                    },
                    "name": {
                      "type": "string"
                    },
                    "description": {
                      "type": "string"
                    },
                    "image_url": {
                      "type": "string",
                      "nullable": true
                    },
                    "template_id": {
                      "type": "string"
                    },
                    "template_revision": {
                      "type": "number"
                    },
                    "sheet_publication_id": {
                      "type": "string"
                    },
                    "private_notes": {
                      "type": "string"
                    },
                    "visibility": {
                      "type": "string",
                      "enum": [
                        "master",
                        "members"
                      ]
                    },
                    "profile": {
                      "type": "object",
                      "properties": {
                        "attributes": {
                          "type": "object",
                          "properties": {},
                          "additionalProperties": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          }
                        },
                        "resources": {
                          "type": "object",
                          "properties": {},
                          "additionalProperties": {
                            "type": "number"
                          }
                        },
                        "inventory": {
                          "type": "array",
                          "items": {
                            "type": "object",
                            "properties": {
                              "item_id": {
                                "type": "string"
                              },
                              "quantity": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "item_id",
                              "quantity"
                            ],
                            "additionalProperties": false
                          }
                        },
                        "abilities": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        },
                        "effects": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        },
                        "rewards": {
                          "type": "object",
                          "properties": {
                            "xp": {
                              "type": "number"
                            },
                            "currency": {
                              "type": "number"
                            },
                            "items": {
                              "type": "array",
                              "items": {
                                "type": "object",
                                "properties": {
                                  "item_id": {
                                    "type": "string"
                                  },
                                  "quantity": {
                                    "type": "number"
                                  }
                                },
                                "required": [
                                  "item_id",
                                  "quantity"
                                ],
                                "additionalProperties": false
                              }
                            }
                          },
                          "additionalProperties": false
                        }
                      },
                      "additionalProperties": false
                    },
                    "state": {
                      "type": "object",
                      "properties": {
                        "attributes": {
                          "type": "object",
                          "properties": {},
                          "additionalProperties": {}
                        },
                        "resources": {
                          "type": "object",
                          "properties": {},
                          "additionalProperties": {
                            "type": "object",
                            "properties": {
                              "current": {
                                "type": "number"
                              },
                              "maximum": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "current",
                              "maximum"
                            ],
                            "additionalProperties": false
                          }
                        }
                      },
                      "required": [
                        "attributes",
                        "resources"
                      ],
                      "additionalProperties": false
                    },
                    "initiative": {
                      "type": "number",
                      "nullable": true
                    },
                    "archived": {
                      "type": "boolean"
                    }
                  },
                  "required": [
                    "id",
                    "kind",
                    "name",
                    "description",
                    "image_url",
                    "template_id",
                    "template_revision",
                    "sheet_publication_id",
                    "private_notes",
                    "visibility",
                    "profile",
                    "state",
                    "initiative",
                    "archived"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "combat": {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "free",
                  "rounds",
                  "turns"
                ]
              },
              "initiative": {
                "type": "string",
                "enum": [
                  "none",
                  "fixed",
                  "variable"
                ]
              },
              "round": {
                "type": "number"
              },
              "turn": {
                "type": "number"
              },
              "active_character_id": {
                "type": "string",
                "nullable": true
              }
            },
            "required": [
              "mode",
              "initiative",
              "round",
              "turn",
              "active_character_id"
            ],
            "additionalProperties": false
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
                "joined_at": {
                  "type": "string"
                },
                "initiative": {
                  "type": "number",
                  "nullable": true
                }
              },
              "required": [
                "character_id",
                "character_name",
                "joined_at"
              ],
              "additionalProperties": false
            }
          },
          "history": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "revision": {
                  "type": "number"
                },
                "action": {
                  "type": "string",
                  "enum": [
                    "start",
                    "pause",
                    "resume",
                    "end",
                    "add_participant",
                    "remove_participant",
                    "configure_combat",
                    "set_initiative",
                    "move_participant",
                    "advance_combat",
                    "spawn_entities",
                    "duplicate_entity",
                    "archive_entity",
                    "update_entity"
                  ]
                },
                "recorded_at": {
                  "type": "string"
                },
                "character_name": {
                  "type": "string",
                  "nullable": true
                },
                "round": {
                  "type": "number",
                  "nullable": true
                },
                "turn": {
                  "type": "number",
                  "nullable": true
                }
              },
              "required": [
                "revision",
                "action",
                "recorded_at",
                "character_name"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "id",
          "title",
          "status",
          "revision",
          "started_at",
          "ended_at",
          "participants",
          "history"
        ],
        "additionalProperties": false,
        "nullable": true
      }
    },
    "required": [
      "can_manage",
      "room_open",
      "candidates",
      "encounter"
    ],
    "additionalProperties": false
  },
  "EntityItemStack": {
    "type": "object",
    "properties": {
      "item_id": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      }
    },
    "required": [
      "item_id",
      "quantity"
    ],
    "additionalProperties": false
  },
  "EntityTemplateProfile": {
    "type": "object",
    "properties": {
      "attributes": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "number"
            },
            {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          ]
        }
      },
      "resources": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "number"
        }
      },
      "inventory": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "item_id": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            }
          },
          "required": [
            "item_id",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "abilities": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "effects": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "rewards": {
        "type": "object",
        "properties": {
          "xp": {
            "type": "number"
          },
          "currency": {
            "type": "number"
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "item_id": {
                  "type": "string"
                },
                "quantity": {
                  "type": "number"
                }
              },
              "required": [
                "item_id",
                "quantity"
              ],
              "additionalProperties": false
            }
          }
        },
        "additionalProperties": false
      }
    },
    "additionalProperties": false
  },
  "EntityDirectoryEntry": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "npc",
          "creature"
        ]
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "locality_id": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "kind",
      "name",
      "description",
      "image_url",
      "locality_id"
    ],
    "additionalProperties": false
  },
  "EntityTemplateInput": {
    "type": "object",
    "properties": {
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "npc",
          "creature"
        ]
      },
      "name": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "locality_id": {
        "type": "string",
        "nullable": true
      },
      "visibility": {
        "type": "string",
        "enum": [
          "master",
          "members"
        ]
      },
      "private_notes": {
        "type": "string"
      },
      "profile": {
        "type": "object",
        "properties": {
          "attributes": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "number"
                },
                {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              ]
            }
          },
          "resources": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "type": "number"
            }
          },
          "inventory": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "item_id": {
                  "type": "string"
                },
                "quantity": {
                  "type": "number"
                }
              },
              "required": [
                "item_id",
                "quantity"
              ],
              "additionalProperties": false
            }
          },
          "abilities": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effects": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "rewards": {
            "type": "object",
            "properties": {
              "xp": {
                "type": "number"
              },
              "currency": {
                "type": "number"
              },
              "items": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "item_id": {
                      "type": "string"
                    },
                    "quantity": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "item_id",
                    "quantity"
                  ],
                  "additionalProperties": false
                }
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      },
      "archived": {
        "type": "boolean"
      }
    },
    "required": [
      "description",
      "kind",
      "name",
      "image_url",
      "locality_id",
      "visibility",
      "private_notes",
      "profile",
      "archived"
    ],
    "additionalProperties": false
  },
  "EntityTemplate": {
    "type": "object",
    "properties": {
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "npc",
          "creature"
        ]
      },
      "name": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "locality_id": {
        "type": "string",
        "nullable": true
      },
      "visibility": {
        "type": "string",
        "enum": [
          "master",
          "members"
        ]
      },
      "private_notes": {
        "type": "string"
      },
      "profile": {
        "type": "object",
        "properties": {
          "attributes": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "number"
                },
                {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              ]
            }
          },
          "resources": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "type": "number"
            }
          },
          "inventory": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "item_id": {
                  "type": "string"
                },
                "quantity": {
                  "type": "number"
                }
              },
              "required": [
                "item_id",
                "quantity"
              ],
              "additionalProperties": false
            }
          },
          "abilities": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effects": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "rewards": {
            "type": "object",
            "properties": {
              "xp": {
                "type": "number"
              },
              "currency": {
                "type": "number"
              },
              "items": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "item_id": {
                      "type": "string"
                    },
                    "quantity": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "item_id",
                    "quantity"
                  ],
                  "additionalProperties": false
                }
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      },
      "archived": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      },
      "sheet_publication_id": {
        "type": "string"
      }
    },
    "required": [
      "description",
      "kind",
      "name",
      "image_url",
      "locality_id",
      "visibility",
      "private_notes",
      "profile",
      "archived",
      "id",
      "revision",
      "sheet_publication_id"
    ],
    "additionalProperties": false
  },
  "EntityLibrary": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "can_manage": {
            "type": "boolean"
          },
          "entries": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "description": {
                  "type": "string"
                },
                "kind": {
                  "type": "string",
                  "enum": [
                    "npc",
                    "creature"
                  ]
                },
                "name": {
                  "type": "string"
                },
                "image_url": {
                  "type": "string",
                  "nullable": true
                },
                "locality_id": {
                  "type": "string",
                  "nullable": true
                },
                "visibility": {
                  "type": "string",
                  "enum": [
                    "master",
                    "members"
                  ]
                },
                "private_notes": {
                  "type": "string"
                },
                "profile": {
                  "type": "object",
                  "properties": {
                    "attributes": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      }
                    },
                    "resources": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "type": "number"
                      }
                    },
                    "inventory": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "item_id": {
                            "type": "string"
                          },
                          "quantity": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "item_id",
                          "quantity"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "abilities": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "effects": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "rewards": {
                      "type": "object",
                      "properties": {
                        "xp": {
                          "type": "number"
                        },
                        "currency": {
                          "type": "number"
                        },
                        "items": {
                          "type": "array",
                          "items": {
                            "type": "object",
                            "properties": {
                              "item_id": {
                                "type": "string"
                              },
                              "quantity": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "item_id",
                              "quantity"
                            ],
                            "additionalProperties": false
                          }
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "additionalProperties": false
                },
                "archived": {
                  "type": "boolean"
                },
                "id": {
                  "type": "string"
                },
                "revision": {
                  "type": "number"
                },
                "sheet_publication_id": {
                  "type": "string"
                }
              },
              "required": [
                "description",
                "kind",
                "name",
                "image_url",
                "locality_id",
                "visibility",
                "private_notes",
                "profile",
                "archived",
                "id",
                "revision",
                "sheet_publication_id"
              ],
              "additionalProperties": false
            }
          },
          "localities": {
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
          }
        },
        "required": [
          "can_manage",
          "entries",
          "localities"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "can_manage": {
            "type": "boolean"
          },
          "entries": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string"
                },
                "kind": {
                  "type": "string",
                  "enum": [
                    "npc",
                    "creature"
                  ]
                },
                "name": {
                  "type": "string"
                },
                "description": {
                  "type": "string"
                },
                "image_url": {
                  "type": "string",
                  "nullable": true
                },
                "locality_id": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "id",
                "kind",
                "name",
                "description",
                "image_url",
                "locality_id"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "can_manage",
          "entries"
        ],
        "additionalProperties": false
      }
    ]
  },
  "SheetEquipmentSlot": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "category_ids": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "EquipmentBonuses": {
    "type": "object",
    "properties": {
      "modifiers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "target_key": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            }
          },
          "required": [
            "target_key",
            "amount"
          ],
          "additionalProperties": false
        }
      },
      "ability_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "effect_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "additionalProperties": false
  },
  "SheetEquipmentSet": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "pieces": {
        "type": "number"
      },
      "modifiers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "target_key": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            }
          },
          "required": [
            "target_key",
            "amount"
          ],
          "additionalProperties": false
        }
      },
      "ability_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "effect_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "key",
      "label",
      "pieces"
    ],
    "additionalProperties": false
  },
  "ItemEquipmentConfiguration": {
    "type": "object",
    "properties": {
      "slot_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "prerequisites": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "level"
                  ]
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "attribute"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "field_key",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "choice"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                }
              },
              "required": [
                "kind",
                "field_key",
                "value"
              ],
              "additionalProperties": false
            }
          ]
        }
      },
      "set_key": {
        "type": "string"
      },
      "bound": {
        "type": "boolean"
      },
      "modifiers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "target_key": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            }
          },
          "required": [
            "target_key",
            "amount"
          ],
          "additionalProperties": false
        }
      },
      "ability_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "effect_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "slot_keys"
    ],
    "additionalProperties": false
  },
  "EquipmentEligibility": {
    "type": "string",
    "enum": [
      "eligible",
      "not_configured",
      "slot_unavailable",
      "slot_occupied",
      "category_mismatch",
      "prerequisite_unmet",
      "archived"
    ]
  },
  "CharacterEquipment": {
    "type": "object",
    "properties": {
      "slots": {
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
            "category_ids": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "candidates": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "item_name": {
              "type": "string"
            },
            "slot_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "eligibility": {
              "type": "string",
              "enum": [
                "eligible",
                "not_configured",
                "slot_unavailable",
                "slot_occupied",
                "category_mismatch",
                "prerequisite_unmet",
                "archived"
              ]
            }
          },
          "required": [
            "stack_id",
            "item_name",
            "slot_keys",
            "eligibility"
          ],
          "additionalProperties": false
        }
      },
      "equipped": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "stack_id": {
              "type": "string"
            },
            "slot_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "stack_id",
            "slot_keys"
          ],
          "additionalProperties": false
        }
      },
      "active_sets": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "modifiers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "target_key": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            }
          },
          "required": [
            "target_key",
            "amount"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "slots",
      "candidates"
    ],
    "additionalProperties": false
  },
  "EquipmentChange": {
    "type": "object",
    "properties": {
      "request_id": {
        "type": "string"
      },
      "stack_id": {
        "type": "string"
      },
      "equipped": {
        "type": "boolean"
      }
    },
    "required": [
      "request_id",
      "stack_id",
      "equipped"
    ],
    "additionalProperties": false
  },
  "EquipmentChangeResult": {
    "type": "object",
    "properties": {
      "equipped": {
        "type": "boolean"
      }
    },
    "required": [
      "equipped"
    ],
    "additionalProperties": false
  },
  "AdministrativeEvent": {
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
      },
      "timezone": {
        "type": "string"
      },
      "status": {
        "type": "string",
        "enum": [
          "cancelled",
          "scheduled",
          "in_progress",
          "finished"
        ]
      },
      "revision": {
        "type": "number"
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "registration_enabled": {
        "type": "boolean"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      },
      "finished_at": {
        "type": "string",
        "nullable": true
      },
      "cancelled_at": {
        "type": "string",
        "nullable": true
      },
      "registered_count": {
        "type": "number"
      },
      "series_revision": {
        "type": "number",
        "nullable": true
      },
      "location_name": {
        "type": "string",
        "nullable": true
      },
      "series_id": {
        "type": "string",
        "nullable": true
      },
      "series_ordinal": {
        "type": "number",
        "nullable": true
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
      "updated_at",
      "timezone",
      "status",
      "revision",
      "location_id",
      "registration_enabled",
      "capacity",
      "finished_at",
      "cancelled_at",
      "registered_count"
    ],
    "additionalProperties": false
  },
  "EventSaveInput": {
    "type": "object",
    "properties": {
      "timezone": {
        "type": "string"
      },
      "local_starts_at": {
        "type": "string"
      },
      "local_ends_at": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "registration_enabled": {
        "type": "boolean"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "start_offset_seconds": {
        "type": "number"
      },
      "end_offset_seconds": {
        "type": "number"
      }
    },
    "required": [
      "timezone",
      "local_starts_at",
      "local_ends_at",
      "title",
      "description",
      "location_id",
      "registration_enabled",
      "capacity",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "EventTimeInput": {
    "type": "object",
    "properties": {
      "timezone": {
        "type": "string"
      },
      "local_starts_at": {
        "type": "string"
      },
      "local_ends_at": {
        "type": "string"
      }
    },
    "required": [
      "timezone",
      "local_starts_at",
      "local_ends_at"
    ],
    "additionalProperties": false
  },
  "EventTimePreview": {
    "type": "object",
    "properties": {
      "start_options": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "instant": {
              "type": "string"
            },
            "offset_seconds": {
              "type": "number"
            }
          },
          "required": [
            "instant",
            "offset_seconds"
          ],
          "additionalProperties": false
        }
      },
      "end_options": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "instant": {
              "type": "string"
            },
            "offset_seconds": {
              "type": "number"
            }
          },
          "required": [
            "instant",
            "offset_seconds"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "start_options",
      "end_options"
    ],
    "additionalProperties": false
  },
  "EventAgenda": {
    "type": "object",
    "properties": {
      "days": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "date": {
              "type": "string"
            },
            "count": {
              "type": "number"
            }
          },
          "required": [
            "date",
            "count"
          ],
          "additionalProperties": false
        }
      },
      "events": {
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
            },
            "timezone": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "cancelled",
                "scheduled",
                "in_progress",
                "finished"
              ]
            },
            "revision": {
              "type": "number"
            },
            "location_id": {
              "type": "string",
              "nullable": true
            },
            "registration_enabled": {
              "type": "boolean"
            },
            "capacity": {
              "type": "number",
              "nullable": true
            },
            "finished_at": {
              "type": "string",
              "nullable": true
            },
            "cancelled_at": {
              "type": "string",
              "nullable": true
            },
            "registered_count": {
              "type": "number"
            },
            "series_revision": {
              "type": "number",
              "nullable": true
            },
            "location_name": {
              "type": "string",
              "nullable": true
            },
            "series_id": {
              "type": "string",
              "nullable": true
            },
            "series_ordinal": {
              "type": "number",
              "nullable": true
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
            "updated_at",
            "timezone",
            "status",
            "revision",
            "location_id",
            "registration_enabled",
            "capacity",
            "finished_at",
            "cancelled_at",
            "registered_count"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "days",
      "events",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "EventHistory": {
    "type": "object",
    "properties": {
      "history": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "action": {
              "type": "string"
            },
            "occurred_at": {
              "type": "string"
            },
            "actor_name": {
              "type": "string",
              "nullable": true
            },
            "before": {
              "type": "object",
              "properties": {},
              "additionalProperties": {},
              "nullable": true
            },
            "after": {
              "type": "object",
              "properties": {},
              "additionalProperties": {},
              "nullable": true
            }
          },
          "required": [
            "id",
            "action",
            "occurred_at",
            "actor_name",
            "before",
            "after"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "history"
    ],
    "additionalProperties": false
  },
  "EventAgendaQuery": {
    "type": "object",
    "properties": {
      "from": {
        "type": "string"
      },
      "to": {
        "type": "string"
      },
      "timezone": {
        "type": "string"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      },
      "status": {
        "type": "string",
        "enum": [
          "cancelled",
          "scheduled",
          "in_progress",
          "finished"
        ]
      }
    },
    "required": [
      "from",
      "to",
      "timezone",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "EventSeriesInput": {
    "type": "object",
    "properties": {
      "timezone": {
        "type": "string"
      },
      "local_starts_at": {
        "type": "string"
      },
      "local_ends_at": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "registration_enabled": {
        "type": "boolean"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "frequency": {
        "type": "string",
        "enum": [
          "daily",
          "weekly",
          "monthly"
        ]
      },
      "count": {
        "type": "number"
      },
      "choices": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "object",
          "properties": {
            "skip": {
              "type": "boolean"
            },
            "start_offset_seconds": {
              "type": "number"
            },
            "end_offset_seconds": {
              "type": "number"
            }
          },
          "additionalProperties": false
        }
      }
    },
    "required": [
      "timezone",
      "local_starts_at",
      "local_ends_at",
      "title",
      "description",
      "location_id",
      "registration_enabled",
      "capacity",
      "expected_revision",
      "frequency",
      "count",
      "choices"
    ],
    "additionalProperties": false
  },
  "EventSeriesPreview": {
    "type": "object",
    "properties": {
      "ready": {
        "type": "boolean"
      },
      "occurrences": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "ordinal": {
              "type": "number"
            },
            "local_starts_at": {
              "type": "string"
            },
            "local_ends_at": {
              "type": "string"
            },
            "start_options": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "instant": {
                    "type": "string"
                  },
                  "offset_seconds": {
                    "type": "number"
                  }
                },
                "required": [
                  "instant",
                  "offset_seconds"
                ],
                "additionalProperties": false
              }
            },
            "end_options": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "instant": {
                    "type": "string"
                  },
                  "offset_seconds": {
                    "type": "number"
                  }
                },
                "required": [
                  "instant",
                  "offset_seconds"
                ],
                "additionalProperties": false
              }
            },
            "skipped": {
              "type": "boolean"
            },
            "starts_at": {
              "type": "string",
              "nullable": true
            },
            "ends_at": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "ordinal",
            "local_starts_at",
            "local_ends_at",
            "start_options",
            "end_options",
            "skipped",
            "starts_at",
            "ends_at"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "ready",
      "occurrences"
    ],
    "additionalProperties": false
  },
  "EventParticipants": {
    "type": "object",
    "properties": {
      "mine": {
        "type": "object",
        "properties": {
          "user_id": {
            "type": "string"
          },
          "character_id": {
            "type": "string"
          },
          "status": {
            "type": "string",
            "enum": [
              "cancelled",
              "registered"
            ]
          },
          "attendance": {
            "type": "string",
            "enum": [
              "unvalidated",
              "present",
              "absent"
            ]
          },
          "revision": {
            "type": "number"
          },
          "updated_at": {
            "type": "string"
          }
        },
        "required": [
          "user_id",
          "character_id",
          "status",
          "attendance",
          "revision",
          "updated_at"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "registrations": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "user_id": {
              "type": "string"
            },
            "character_id": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "cancelled",
                "registered"
              ]
            },
            "attendance": {
              "type": "string",
              "enum": [
                "unvalidated",
                "present",
                "absent"
              ]
            },
            "revision": {
              "type": "number"
            },
            "updated_at": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            },
            "display_name": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "user_id",
            "character_id",
            "status",
            "attendance",
            "revision",
            "updated_at",
            "character_name",
            "display_name"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      },
      "registered_count": {
        "type": "number"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      }
    },
    "required": [
      "mine",
      "registrations",
      "total",
      "page",
      "page_size",
      "registered_count",
      "capacity"
    ],
    "additionalProperties": false
  },
  "EventRegistrationInput": {
    "type": "object",
    "properties": {
      "character_id": {
        "type": "string"
      },
      "idempotency_key": {
        "type": "string"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "character_id",
      "idempotency_key"
    ],
    "additionalProperties": false
  },
  "EventFutureSaveInput": {
    "type": "object",
    "properties": {
      "timezone": {
        "type": "string"
      },
      "local_starts_at": {
        "type": "string"
      },
      "local_ends_at": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "registration_enabled": {
        "type": "boolean"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "expected_series_revision": {
        "type": "number"
      },
      "future_choices": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "object",
          "properties": {
            "skip": {
              "type": "boolean"
            },
            "start_offset_seconds": {
              "type": "number"
            },
            "end_offset_seconds": {
              "type": "number"
            }
          },
          "additionalProperties": false
        }
      },
      "start_offset_seconds": {
        "type": "number"
      },
      "end_offset_seconds": {
        "type": "number"
      }
    },
    "required": [
      "timezone",
      "local_starts_at",
      "local_ends_at",
      "title",
      "description",
      "location_id",
      "registration_enabled",
      "capacity",
      "expected_revision",
      "expected_series_revision",
      "future_choices"
    ],
    "additionalProperties": false
  },
  "EventRewardPlan": {
    "type": "object",
    "properties": {
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "quantity": {
        "type": "number"
      },
      "currency_amount": {
        "type": "number"
      },
      "xp_source_id": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "item_id",
      "quantity",
      "currency_amount",
      "xp_source_id"
    ],
    "additionalProperties": false
  },
  "EventRewardResult": {
    "type": "object",
    "properties": {
      "event_revision": {
        "type": "number"
      },
      "editable": {
        "type": "boolean"
      },
      "plan": {
        "type": "object",
        "properties": {
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false
      },
      "snapshot": {
        "type": "object",
        "properties": {
          "item_name": {
            "type": "string",
            "nullable": true
          },
          "currency_name": {
            "type": "string"
          },
          "xp_name": {
            "type": "string",
            "nullable": true
          },
          "xp_type": {
            "type": "string",
            "enum": [
              "custom",
              "daily_login",
              "mission",
              "fight"
            ],
            "nullable": true
          },
          "xp_amount": {
            "type": "number"
          },
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "item_name",
          "currency_name",
          "xp_name",
          "xp_type",
          "xp_amount",
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "grants": {
        "type": "number"
      }
    },
    "required": [
      "event_revision",
      "editable",
      "plan",
      "snapshot",
      "grants"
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
      },
      "expected_revision": {
        "type": "number"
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
      },
      "series_id": {
        "type": "string",
        "nullable": true
      },
      "series_ordinal": {
        "type": "number",
        "nullable": true
      },
      "series_revision": {
        "type": "number",
        "nullable": true
      },
      "location_name": {
        "type": "string",
        "nullable": true
      },
      "timezone": {
        "type": "string"
      },
      "status": {
        "type": "string",
        "enum": [
          "cancelled",
          "scheduled",
          "in_progress",
          "finished"
        ]
      },
      "revision": {
        "type": "number"
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "registration_enabled": {
        "type": "boolean"
      },
      "capacity": {
        "type": "number",
        "nullable": true
      },
      "finished_at": {
        "type": "string",
        "nullable": true
      },
      "cancelled_at": {
        "type": "string",
        "nullable": true
      },
      "registered_count": {
        "type": "number"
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
      "item_rules": {
        "type": "object",
        "properties": {
          "properties": {
            "type": "object",
            "properties": {
              "weight": {
                "type": "number"
              },
              "capacity": {
                "type": "number"
              },
              "durability": {
                "type": "number"
              },
              "uses": {
                "type": "number"
              },
              "custom": {
                "type": "object",
                "properties": {},
                "additionalProperties": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "boolean"
                    },
                    {
                      "type": "boolean"
                    }
                  ]
                }
              }
            },
            "additionalProperties": false
          },
          "consumable": {
            "type": "object",
            "properties": {
              "prerequisites": {
                "type": "array",
                "items": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "level"
                          ]
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "attribute"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "choice"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "value": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "value"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "recover": {
                "type": "object",
                "properties": {
                  "resource_key": {
                    "type": "string"
                  },
                  "amount": {
                    "type": "number"
                  }
                },
                "required": [
                  "resource_key",
                  "amount"
                ],
                "additionalProperties": false
              },
              "apply_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "remove_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "action_key": {
                "type": "string"
              },
              "grant_ability": {
                "type": "object",
                "properties": {
                  "key": {
                    "type": "string"
                  },
                  "duration_minutes": {
                    "type": "number"
                  }
                },
                "required": [
                  "key",
                  "duration_minutes"
                ],
                "additionalProperties": false
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      },
      "can_consume": {
        "type": "boolean"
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
            "item_rules": {
              "type": "object",
              "properties": {
                "properties": {
                  "type": "object",
                  "properties": {
                    "weight": {
                      "type": "number"
                    },
                    "capacity": {
                      "type": "number"
                    },
                    "durability": {
                      "type": "number"
                    },
                    "uses": {
                      "type": "number"
                    },
                    "custom": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "boolean"
                          },
                          {
                            "type": "boolean"
                          }
                        ]
                      }
                    }
                  },
                  "additionalProperties": false
                },
                "consumable": {
                  "type": "object",
                  "properties": {
                    "prerequisites": {
                      "type": "array",
                      "items": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "level"
                                ]
                              },
                              "minimum": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "kind",
                              "minimum"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "attribute"
                                ]
                              },
                              "field_key": {
                                "type": "string"
                              },
                              "minimum": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "kind",
                              "field_key",
                              "minimum"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "choice"
                                ]
                              },
                              "field_key": {
                                "type": "string"
                              },
                              "value": {
                                "type": "string"
                              }
                            },
                            "required": [
                              "kind",
                              "field_key",
                              "value"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      }
                    },
                    "recover": {
                      "type": "object",
                      "properties": {
                        "resource_key": {
                          "type": "string"
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "resource_key",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    "apply_conditions": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "remove_conditions": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "action_key": {
                      "type": "string"
                    },
                    "grant_ability": {
                      "type": "object",
                      "properties": {
                        "key": {
                          "type": "string"
                        },
                        "duration_minutes": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "key",
                        "duration_minutes"
                      ],
                      "additionalProperties": false
                    }
                  },
                  "additionalProperties": false
                }
              },
              "additionalProperties": false
            },
            "can_consume": {
              "type": "boolean"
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
  "ItemProperties": {
    "type": "object",
    "properties": {
      "weight": {
        "type": "number"
      },
      "capacity": {
        "type": "number"
      },
      "durability": {
        "type": "number"
      },
      "uses": {
        "type": "number"
      },
      "custom": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "number"
            },
            {
              "type": "boolean"
            },
            {
              "type": "boolean"
            }
          ]
        }
      }
    },
    "additionalProperties": false
  },
  "ItemConsumable": {
    "type": "object",
    "properties": {
      "prerequisites": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "level"
                  ]
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "attribute"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "field_key",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "choice"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                }
              },
              "required": [
                "kind",
                "field_key",
                "value"
              ],
              "additionalProperties": false
            }
          ]
        }
      },
      "recover": {
        "type": "object",
        "properties": {
          "resource_key": {
            "type": "string"
          },
          "amount": {
            "type": "number"
          }
        },
        "required": [
          "resource_key",
          "amount"
        ],
        "additionalProperties": false
      },
      "apply_conditions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "remove_conditions": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "action_key": {
        "type": "string"
      },
      "grant_ability": {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "duration_minutes": {
            "type": "number"
          }
        },
        "required": [
          "key",
          "duration_minutes"
        ],
        "additionalProperties": false
      }
    },
    "additionalProperties": false
  },
  "ItemRules": {
    "type": "object",
    "properties": {
      "properties": {
        "type": "object",
        "properties": {
          "weight": {
            "type": "number"
          },
          "capacity": {
            "type": "number"
          },
          "durability": {
            "type": "number"
          },
          "uses": {
            "type": "number"
          },
          "custom": {
            "type": "object",
            "properties": {},
            "additionalProperties": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "number"
                },
                {
                  "type": "boolean"
                },
                {
                  "type": "boolean"
                }
              ]
            }
          }
        },
        "additionalProperties": false
      },
      "consumable": {
        "type": "object",
        "properties": {
          "prerequisites": {
            "type": "array",
            "items": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "level"
                      ]
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "attribute"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "choice"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "value": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "value"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "recover": {
            "type": "object",
            "properties": {
              "resource_key": {
                "type": "string"
              },
              "amount": {
                "type": "number"
              }
            },
            "required": [
              "resource_key",
              "amount"
            ],
            "additionalProperties": false
          },
          "apply_conditions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "remove_conditions": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "action_key": {
            "type": "string"
          },
          "grant_ability": {
            "type": "object",
            "properties": {
              "key": {
                "type": "string"
              },
              "duration_minutes": {
                "type": "number"
              }
            },
            "required": [
              "key",
              "duration_minutes"
            ],
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      }
    },
    "additionalProperties": false
  },
  "ItemConsumption": {
    "type": "object",
    "properties": {
      "stack_id": {
        "type": "string"
      },
      "request_id": {
        "type": "string"
      }
    },
    "required": [
      "stack_id",
      "request_id"
    ],
    "additionalProperties": false
  },
  "ItemConsumptionResult": {
    "type": "object",
    "properties": {
      "quantity": {
        "type": "number"
      },
      "recovered": {
        "type": "number"
      }
    },
    "required": [
      "quantity",
      "recovered"
    ],
    "additionalProperties": false
  },
  "LocalityEntryStatus": {
    "type": "string",
    "enum": [
      "ok",
      "not_found",
      "forbidden",
      "level_required",
      "route_required"
    ]
  },
  "LocalityNavigationInput": {
    "type": "object",
    "properties": {
      "parent_id": {
        "type": "string",
        "nullable": true
      },
      "secret": {
        "type": "boolean"
      },
      "minimum_level": {
        "type": "number",
        "nullable": true
      },
      "entry_mode": {
        "type": "string",
        "enum": [
          "free",
          "connected"
        ]
      },
      "map_x": {
        "type": "number",
        "nullable": true
      },
      "map_y": {
        "type": "number",
        "nullable": true
      },
      "connections": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "parent_id",
      "secret",
      "minimum_level",
      "entry_mode",
      "map_x",
      "map_y",
      "connections",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "LocalityMapRoom": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "parent_id": {
        "type": "string",
        "nullable": true
      },
      "secret": {
        "type": "boolean",
        "nullable": true
      },
      "minimum_level": {
        "type": "number",
        "nullable": true
      },
      "entry_mode": {
        "type": "string",
        "enum": [
          "free",
          "connected"
        ]
      },
      "entry_status": {
        "type": "string",
        "enum": [
          "ok",
          "not_found",
          "forbidden",
          "level_required",
          "route_required"
        ],
        "nullable": true
      },
      "map_x": {
        "type": "number",
        "nullable": true
      },
      "map_y": {
        "type": "number",
        "nullable": true
      },
      "connections": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "revision": {
        "type": "number"
      },
      "archived": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name",
      "parent_id",
      "secret",
      "minimum_level",
      "entry_mode",
      "entry_status",
      "map_x",
      "map_y",
      "connections",
      "revision",
      "archived"
    ],
    "additionalProperties": false
  },
  "LocalityMapPage": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "rooms": {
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
            "parent_id": {
              "type": "string",
              "nullable": true
            },
            "secret": {
              "type": "boolean",
              "nullable": true
            },
            "minimum_level": {
              "type": "number",
              "nullable": true
            },
            "entry_mode": {
              "type": "string",
              "enum": [
                "free",
                "connected"
              ]
            },
            "entry_status": {
              "type": "string",
              "enum": [
                "ok",
                "not_found",
                "forbidden",
                "level_required",
                "route_required"
              ],
              "nullable": true
            },
            "map_x": {
              "type": "number",
              "nullable": true
            },
            "map_y": {
              "type": "number",
              "nullable": true
            },
            "connections": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "revision": {
              "type": "number"
            },
            "archived": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "name",
            "parent_id",
            "secret",
            "minimum_level",
            "entry_mode",
            "entry_status",
            "map_x",
            "map_y",
            "connections",
            "revision",
            "archived"
          ],
          "additionalProperties": false
        }
      },
      "current_room_id": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "status",
      "rooms",
      "current_room_id"
    ],
    "additionalProperties": false
  },
  "LocalityNavigationSaved": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "id",
      "revision"
    ],
    "additionalProperties": false
  },
  "LocalityMoveResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "room_id": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "room_id"
    ],
    "additionalProperties": false
  },
  "LocalityContentEntry": {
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
  },
  "LocalityCampaignContent": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "npcs": {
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
      "shops": {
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
      "encounters": {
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
      "missions": {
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
      "sessions": {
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
      }
    },
    "required": [
      "status",
      "npcs",
      "shops",
      "encounters",
      "missions",
      "sessions"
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
  "MissionCompletionMode": {
    "type": "string",
    "enum": [
      "approval",
      "automatic"
    ]
  },
  "MissionRewardPlan": {
    "type": "object",
    "properties": {
      "ability_key": {
        "type": "string",
        "nullable": true
      },
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "quantity": {
        "type": "number"
      },
      "currency_amount": {
        "type": "number"
      },
      "xp_source_id": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "ability_key",
      "item_id",
      "quantity",
      "currency_amount",
      "xp_source_id"
    ],
    "additionalProperties": false
  },
  "MissionRewardSaveInput": {
    "type": "object",
    "properties": {
      "completion_mode": {
        "type": "string",
        "enum": [
          "approval",
          "automatic"
        ]
      },
      "expected_revision": {
        "type": "number"
      },
      "plan": {
        "type": "object",
        "properties": {
          "ability_key": {
            "type": "string",
            "nullable": true
          },
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "ability_key",
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "completion_mode",
      "expected_revision",
      "plan"
    ],
    "additionalProperties": false
  },
  "MissionRewardSnapshot": {
    "type": "object",
    "properties": {
      "item_name": {
        "type": "string",
        "nullable": true
      },
      "currency_name": {
        "type": "string"
      },
      "xp_name": {
        "type": "string",
        "nullable": true
      },
      "xp_type": {
        "type": "string",
        "enum": [
          "custom",
          "daily_login",
          "mission",
          "fight"
        ],
        "nullable": true
      },
      "xp_amount": {
        "type": "number"
      },
      "ability_name": {
        "type": "string",
        "nullable": true
      },
      "ability_key": {
        "type": "string",
        "nullable": true
      },
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "quantity": {
        "type": "number"
      },
      "currency_amount": {
        "type": "number"
      },
      "xp_source_id": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "item_name",
      "currency_name",
      "xp_name",
      "xp_type",
      "xp_amount",
      "ability_name",
      "ability_key",
      "item_id",
      "quantity",
      "currency_amount",
      "xp_source_id"
    ],
    "additionalProperties": false
  },
  "MissionRewardGrant": {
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
      "snapshot": {
        "type": "object",
        "properties": {
          "item_name": {
            "type": "string",
            "nullable": true
          },
          "currency_name": {
            "type": "string"
          },
          "xp_name": {
            "type": "string",
            "nullable": true
          },
          "xp_type": {
            "type": "string",
            "enum": [
              "custom",
              "daily_login",
              "mission",
              "fight"
            ],
            "nullable": true
          },
          "xp_amount": {
            "type": "number"
          },
          "ability_name": {
            "type": "string",
            "nullable": true
          },
          "ability_key": {
            "type": "string",
            "nullable": true
          },
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "item_name",
          "currency_name",
          "xp_name",
          "xp_type",
          "xp_amount",
          "ability_name",
          "ability_key",
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false
      },
      "granted_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "character_id",
      "character_name",
      "snapshot",
      "granted_at"
    ],
    "additionalProperties": false
  },
  "MissionKind": {
    "type": "string",
    "enum": [
      "daily",
      "main",
      "side",
      "recurring",
      "narrative"
    ]
  },
  "MissionState": {
    "type": "string",
    "enum": [
      "accepted",
      "cancelled",
      "in_progress",
      "awaiting_review",
      "completed",
      "failed",
      "expired"
    ]
  },
  "MissionObjective": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "source": {
        "type": "string",
        "enum": [
          "action",
          "attendance",
          "rule_event"
        ]
      },
      "key": {
        "type": "string"
      },
      "required": {
        "type": "number"
      },
      "targeted": {
        "type": "boolean"
      }
    },
    "required": [
      "title",
      "source",
      "key",
      "required",
      "targeted"
    ],
    "additionalProperties": false
  },
  "MissionDefinition": {
    "type": "object",
    "properties": {
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "daily",
          "main",
          "side",
          "recurring",
          "narrative"
        ]
      },
      "participation": {
        "type": "string",
        "enum": [
          "individual",
          "collective"
        ]
      },
      "visibility": {
        "type": "string",
        "enum": [
          "members",
          "assigned"
        ]
      },
      "active": {
        "type": "boolean"
      },
      "deadline": {
        "type": "string",
        "nullable": true
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "require_locality": {
        "type": "boolean"
      },
      "session_id": {
        "type": "string",
        "nullable": true
      },
      "npc_id": {
        "type": "string",
        "nullable": true
      },
      "minimum_level": {
        "type": "number",
        "nullable": true
      },
      "dependencies": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "objectives": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "title": {
              "type": "string"
            },
            "source": {
              "type": "string",
              "enum": [
                "action",
                "attendance",
                "rule_event"
              ]
            },
            "key": {
              "type": "string"
            },
            "required": {
              "type": "number"
            },
            "targeted": {
              "type": "boolean"
            }
          },
          "required": [
            "title",
            "source",
            "key",
            "required",
            "targeted"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "title",
      "description",
      "kind",
      "participation",
      "visibility",
      "active",
      "deadline",
      "image_url",
      "location_id",
      "npc_id",
      "minimum_level",
      "dependencies",
      "objectives"
    ],
    "additionalProperties": false
  },
  "Mission": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      },
      "location_name": {
        "type": "string",
        "nullable": true
      },
      "session_name": {
        "type": "string",
        "nullable": true
      },
      "npc_name": {
        "type": "string",
        "nullable": true
      },
      "completion_mode": {
        "type": "string",
        "enum": [
          "approval",
          "automatic"
        ]
      },
      "reward_plan": {
        "type": "object",
        "properties": {
          "ability_key": {
            "type": "string",
            "nullable": true
          },
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "ability_key",
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "daily",
          "main",
          "side",
          "recurring",
          "narrative"
        ]
      },
      "participation": {
        "type": "string",
        "enum": [
          "individual",
          "collective"
        ]
      },
      "visibility": {
        "type": "string",
        "enum": [
          "members",
          "assigned"
        ]
      },
      "active": {
        "type": "boolean"
      },
      "deadline": {
        "type": "string",
        "nullable": true
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "require_locality": {
        "type": "boolean"
      },
      "session_id": {
        "type": "string",
        "nullable": true
      },
      "npc_id": {
        "type": "string",
        "nullable": true
      },
      "minimum_level": {
        "type": "number",
        "nullable": true
      },
      "dependencies": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "objectives": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "title": {
              "type": "string"
            },
            "source": {
              "type": "string",
              "enum": [
                "action",
                "attendance",
                "rule_event"
              ]
            },
            "key": {
              "type": "string"
            },
            "required": {
              "type": "number"
            },
            "targeted": {
              "type": "boolean"
            }
          },
          "required": [
            "title",
            "source",
            "key",
            "required",
            "targeted"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "id",
      "revision",
      "location_name",
      "npc_name",
      "completion_mode",
      "reward_plan",
      "title",
      "description",
      "kind",
      "participation",
      "visibility",
      "active",
      "deadline",
      "image_url",
      "location_id",
      "npc_id",
      "minimum_level",
      "dependencies",
      "objectives"
    ],
    "additionalProperties": false
  },
  "MissionSaveInput": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "title": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "daily",
          "main",
          "side",
          "recurring",
          "narrative"
        ]
      },
      "participation": {
        "type": "string",
        "enum": [
          "individual",
          "collective"
        ]
      },
      "visibility": {
        "type": "string",
        "enum": [
          "members",
          "assigned"
        ]
      },
      "active": {
        "type": "boolean"
      },
      "deadline": {
        "type": "string",
        "nullable": true
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "require_locality": {
        "type": "boolean"
      },
      "session_id": {
        "type": "string",
        "nullable": true
      },
      "npc_id": {
        "type": "string",
        "nullable": true
      },
      "minimum_level": {
        "type": "number",
        "nullable": true
      },
      "dependencies": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "objectives": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "title": {
              "type": "string"
            },
            "source": {
              "type": "string",
              "enum": [
                "action",
                "attendance",
                "rule_event"
              ]
            },
            "key": {
              "type": "string"
            },
            "required": {
              "type": "number"
            },
            "targeted": {
              "type": "boolean"
            }
          },
          "required": [
            "title",
            "source",
            "key",
            "required",
            "targeted"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "id",
      "expected_revision",
      "title",
      "description",
      "kind",
      "participation",
      "visibility",
      "active",
      "deadline",
      "image_url",
      "location_id",
      "npc_id",
      "minimum_level",
      "dependencies",
      "objectives"
    ],
    "additionalProperties": false
  },
  "MissionOption": {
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
  },
  "MissionRun": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "mission_id": {
        "type": "string"
      },
      "state": {
        "type": "string",
        "enum": [
          "accepted",
          "cancelled",
          "in_progress",
          "awaiting_review",
          "completed",
          "failed",
          "expired"
        ]
      },
      "revision": {
        "type": "number"
      },
      "deadline": {
        "type": "string",
        "nullable": true
      },
      "accepted_at": {
        "type": "string"
      },
      "period": {
        "type": "string",
        "nullable": true
      },
      "participants": {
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
      "completion_mode": {
        "type": "string",
        "enum": [
          "approval",
          "automatic"
        ]
      },
      "reward_snapshot": {
        "type": "object",
        "properties": {
          "item_name": {
            "type": "string",
            "nullable": true
          },
          "currency_name": {
            "type": "string"
          },
          "xp_name": {
            "type": "string",
            "nullable": true
          },
          "xp_type": {
            "type": "string",
            "enum": [
              "custom",
              "daily_login",
              "mission",
              "fight"
            ],
            "nullable": true
          },
          "xp_amount": {
            "type": "number"
          },
          "ability_name": {
            "type": "string",
            "nullable": true
          },
          "ability_key": {
            "type": "string",
            "nullable": true
          },
          "item_id": {
            "type": "string",
            "nullable": true
          },
          "quantity": {
            "type": "number"
          },
          "currency_amount": {
            "type": "number"
          },
          "xp_source_id": {
            "type": "string",
            "nullable": true
          }
        },
        "required": [
          "item_name",
          "currency_name",
          "xp_name",
          "xp_type",
          "xp_amount",
          "ability_name",
          "ability_key",
          "item_id",
          "quantity",
          "currency_amount",
          "xp_source_id"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "reward_blocked": {
        "type": "boolean"
      },
      "reward_grants": {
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
            "snapshot": {
              "type": "object",
              "properties": {
                "item_name": {
                  "type": "string",
                  "nullable": true
                },
                "currency_name": {
                  "type": "string"
                },
                "xp_name": {
                  "type": "string",
                  "nullable": true
                },
                "xp_type": {
                  "type": "string",
                  "enum": [
                    "custom",
                    "daily_login",
                    "mission",
                    "fight"
                  ],
                  "nullable": true
                },
                "xp_amount": {
                  "type": "number"
                },
                "ability_name": {
                  "type": "string",
                  "nullable": true
                },
                "ability_key": {
                  "type": "string",
                  "nullable": true
                },
                "item_id": {
                  "type": "string",
                  "nullable": true
                },
                "quantity": {
                  "type": "number"
                },
                "currency_amount": {
                  "type": "number"
                },
                "xp_source_id": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "item_name",
                "currency_name",
                "xp_name",
                "xp_type",
                "xp_amount",
                "ability_name",
                "ability_key",
                "item_id",
                "quantity",
                "currency_amount",
                "xp_source_id"
              ],
              "additionalProperties": false
            },
            "granted_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "character_id",
            "character_name",
            "snapshot",
            "granted_at"
          ],
          "additionalProperties": false
        }
      },
      "objectives": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "title": {
              "type": "string"
            },
            "source": {
              "type": "string",
              "enum": [
                "action",
                "attendance",
                "rule_event"
              ]
            },
            "key": {
              "type": "string"
            },
            "required": {
              "type": "number"
            },
            "targeted": {
              "type": "boolean"
            },
            "progress": {
              "type": "number"
            }
          },
          "required": [
            "title",
            "source",
            "key",
            "required",
            "targeted",
            "progress"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "id",
      "mission_id",
      "state",
      "revision",
      "deadline",
      "accepted_at",
      "period",
      "participants",
      "completion_mode",
      "reward_snapshot",
      "reward_blocked",
      "reward_grants",
      "objectives"
    ],
    "additionalProperties": false
  },
  "MissionPage": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "missions": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "revision": {
              "type": "number"
            },
            "location_name": {
              "type": "string",
              "nullable": true
            },
            "session_name": {
              "type": "string",
              "nullable": true
            },
            "npc_name": {
              "type": "string",
              "nullable": true
            },
            "completion_mode": {
              "type": "string",
              "enum": [
                "approval",
                "automatic"
              ]
            },
            "reward_plan": {
              "type": "object",
              "properties": {
                "ability_key": {
                  "type": "string",
                  "nullable": true
                },
                "item_id": {
                  "type": "string",
                  "nullable": true
                },
                "quantity": {
                  "type": "number"
                },
                "currency_amount": {
                  "type": "number"
                },
                "xp_source_id": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "ability_key",
                "item_id",
                "quantity",
                "currency_amount",
                "xp_source_id"
              ],
              "additionalProperties": false,
              "nullable": true
            },
            "title": {
              "type": "string"
            },
            "description": {
              "type": "string"
            },
            "kind": {
              "type": "string",
              "enum": [
                "daily",
                "main",
                "side",
                "recurring",
                "narrative"
              ]
            },
            "participation": {
              "type": "string",
              "enum": [
                "individual",
                "collective"
              ]
            },
            "visibility": {
              "type": "string",
              "enum": [
                "members",
                "assigned"
              ]
            },
            "active": {
              "type": "boolean"
            },
            "deadline": {
              "type": "string",
              "nullable": true
            },
            "image_url": {
              "type": "string",
              "nullable": true
            },
            "location_id": {
              "type": "string",
              "nullable": true
            },
            "require_locality": {
              "type": "boolean"
            },
            "session_id": {
              "type": "string",
              "nullable": true
            },
            "npc_id": {
              "type": "string",
              "nullable": true
            },
            "minimum_level": {
              "type": "number",
              "nullable": true
            },
            "dependencies": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "objectives": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "action",
                      "attendance",
                      "rule_event"
                    ]
                  },
                  "key": {
                    "type": "string"
                  },
                  "required": {
                    "type": "number"
                  },
                  "targeted": {
                    "type": "boolean"
                  }
                },
                "required": [
                  "title",
                  "source",
                  "key",
                  "required",
                  "targeted"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "id",
            "revision",
            "location_name",
            "npc_name",
            "completion_mode",
            "reward_plan",
            "title",
            "description",
            "kind",
            "participation",
            "visibility",
            "active",
            "deadline",
            "image_url",
            "location_id",
            "npc_id",
            "minimum_level",
            "dependencies",
            "objectives"
          ],
          "additionalProperties": false
        }
      },
      "runs": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "mission_id": {
              "type": "string"
            },
            "state": {
              "type": "string",
              "enum": [
                "accepted",
                "cancelled",
                "in_progress",
                "awaiting_review",
                "completed",
                "failed",
                "expired"
              ]
            },
            "revision": {
              "type": "number"
            },
            "deadline": {
              "type": "string",
              "nullable": true
            },
            "accepted_at": {
              "type": "string"
            },
            "period": {
              "type": "string",
              "nullable": true
            },
            "participants": {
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
            "completion_mode": {
              "type": "string",
              "enum": [
                "approval",
                "automatic"
              ]
            },
            "reward_snapshot": {
              "type": "object",
              "properties": {
                "item_name": {
                  "type": "string",
                  "nullable": true
                },
                "currency_name": {
                  "type": "string"
                },
                "xp_name": {
                  "type": "string",
                  "nullable": true
                },
                "xp_type": {
                  "type": "string",
                  "enum": [
                    "custom",
                    "daily_login",
                    "mission",
                    "fight"
                  ],
                  "nullable": true
                },
                "xp_amount": {
                  "type": "number"
                },
                "ability_name": {
                  "type": "string",
                  "nullable": true
                },
                "ability_key": {
                  "type": "string",
                  "nullable": true
                },
                "item_id": {
                  "type": "string",
                  "nullable": true
                },
                "quantity": {
                  "type": "number"
                },
                "currency_amount": {
                  "type": "number"
                },
                "xp_source_id": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "item_name",
                "currency_name",
                "xp_name",
                "xp_type",
                "xp_amount",
                "ability_name",
                "ability_key",
                "item_id",
                "quantity",
                "currency_amount",
                "xp_source_id"
              ],
              "additionalProperties": false,
              "nullable": true
            },
            "reward_blocked": {
              "type": "boolean"
            },
            "reward_grants": {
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
                  "snapshot": {
                    "type": "object",
                    "properties": {
                      "item_name": {
                        "type": "string",
                        "nullable": true
                      },
                      "currency_name": {
                        "type": "string"
                      },
                      "xp_name": {
                        "type": "string",
                        "nullable": true
                      },
                      "xp_type": {
                        "type": "string",
                        "enum": [
                          "custom",
                          "daily_login",
                          "mission",
                          "fight"
                        ],
                        "nullable": true
                      },
                      "xp_amount": {
                        "type": "number"
                      },
                      "ability_name": {
                        "type": "string",
                        "nullable": true
                      },
                      "ability_key": {
                        "type": "string",
                        "nullable": true
                      },
                      "item_id": {
                        "type": "string",
                        "nullable": true
                      },
                      "quantity": {
                        "type": "number"
                      },
                      "currency_amount": {
                        "type": "number"
                      },
                      "xp_source_id": {
                        "type": "string",
                        "nullable": true
                      }
                    },
                    "required": [
                      "item_name",
                      "currency_name",
                      "xp_name",
                      "xp_type",
                      "xp_amount",
                      "ability_name",
                      "ability_key",
                      "item_id",
                      "quantity",
                      "currency_amount",
                      "xp_source_id"
                    ],
                    "additionalProperties": false
                  },
                  "granted_at": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "character_id",
                  "character_name",
                  "snapshot",
                  "granted_at"
                ],
                "additionalProperties": false
              }
            },
            "objectives": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "action",
                      "attendance",
                      "rule_event"
                    ]
                  },
                  "key": {
                    "type": "string"
                  },
                  "required": {
                    "type": "number"
                  },
                  "targeted": {
                    "type": "boolean"
                  },
                  "progress": {
                    "type": "number"
                  }
                },
                "required": [
                  "title",
                  "source",
                  "key",
                  "required",
                  "targeted",
                  "progress"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "id",
            "mission_id",
            "state",
            "revision",
            "deadline",
            "accepted_at",
            "period",
            "participants",
            "completion_mode",
            "reward_snapshot",
            "reward_blocked",
            "reward_grants",
            "objectives"
          ],
          "additionalProperties": false
        }
      },
      "options": {
        "type": "object",
        "properties": {
          "characters": {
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
          "locations": {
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
          "npcs": {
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
          "events": {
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
          "sessions": {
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
          "actions": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string",
                  "nullable": true
                },
                "targeted": {
                  "type": "boolean"
                }
              },
              "required": [
                "key",
                "label",
                "targeted"
              ],
              "additionalProperties": false
            }
          },
          "rule_events": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string",
                  "nullable": true
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "reward_abilities": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          }
        },
        "additionalProperties": false
      }
    },
    "required": [
      "status",
      "missions",
      "runs",
      "options"
    ],
    "additionalProperties": false
  },
  "MissionSaveResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "id",
      "revision"
    ],
    "additionalProperties": false
  },
  "MissionTransition": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "run_id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      },
      "state": {
        "type": "string",
        "enum": [
          "accepted",
          "cancelled",
          "in_progress",
          "awaiting_review",
          "completed",
          "failed",
          "expired"
        ]
      }
    },
    "required": [
      "status",
      "run_id",
      "revision",
      "state"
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
  "ProgressionRule": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "linear"
            ]
          },
          "cost": {
            "type": "number"
          },
          "max_level": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "cost"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "progressive"
            ]
          },
          "base": {
            "type": "number"
          },
          "increment": {
            "type": "number"
          },
          "max_level": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "base",
          "increment"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "custom"
            ]
          },
          "thresholds": {
            "type": "array",
            "items": {
              "type": "number"
            }
          },
          "extrapolate": {
            "type": "boolean"
          },
          "max_level": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "thresholds"
        ],
        "additionalProperties": false
      }
    ]
  },
  "ProgressionValues": {
    "type": "object",
    "properties": {
      "level": {
        "type": "number"
      },
      "xp_in_level": {
        "type": "number"
      },
      "xp_to_next_level": {
        "type": "number"
      }
    },
    "required": [
      "level",
      "xp_in_level",
      "xp_to_next_level"
    ],
    "additionalProperties": false
  },
  "ProgressionVersion": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      },
      "rule": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "linear"
                ]
              },
              "cost": {
                "type": "number"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "cost"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "progressive"
                ]
              },
              "base": {
                "type": "number"
              },
              "increment": {
                "type": "number"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "base",
              "increment"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "custom"
                ]
              },
              "thresholds": {
                "type": "array",
                "items": {
                  "type": "number"
                }
              },
              "extrapolate": {
                "type": "boolean"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "thresholds"
            ],
            "additionalProperties": false
          }
        ]
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "revision",
      "rule",
      "created_at"
    ],
    "additionalProperties": false
  },
  "ProgressionSettings": {
    "type": "object",
    "properties": {
      "active_version": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "revision": {
            "type": "number"
          },
          "rule": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "mode": {
                    "type": "string",
                    "enum": [
                      "linear"
                    ]
                  },
                  "cost": {
                    "type": "number"
                  },
                  "max_level": {
                    "type": "number"
                  }
                },
                "required": [
                  "mode",
                  "cost"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "mode": {
                    "type": "string",
                    "enum": [
                      "progressive"
                    ]
                  },
                  "base": {
                    "type": "number"
                  },
                  "increment": {
                    "type": "number"
                  },
                  "max_level": {
                    "type": "number"
                  }
                },
                "required": [
                  "mode",
                  "base",
                  "increment"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "mode": {
                    "type": "string",
                    "enum": [
                      "custom"
                    ]
                  },
                  "thresholds": {
                    "type": "array",
                    "items": {
                      "type": "number"
                    }
                  },
                  "extrapolate": {
                    "type": "boolean"
                  },
                  "max_level": {
                    "type": "number"
                  }
                },
                "required": [
                  "mode",
                  "thresholds"
                ],
                "additionalProperties": false
              }
            ]
          },
          "created_at": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "revision",
          "rule",
          "created_at"
        ],
        "additionalProperties": false
      },
      "existing_characters": {
        "type": "number"
      }
    },
    "required": [
      "active_version",
      "existing_characters"
    ],
    "additionalProperties": false
  },
  "ProgressionPreview": {
    "type": "object",
    "properties": {
      "values": {
        "type": "object",
        "properties": {
          "level": {
            "type": "number"
          },
          "xp_in_level": {
            "type": "number"
          },
          "xp_to_next_level": {
            "type": "number"
          }
        },
        "required": [
          "level",
          "xp_in_level",
          "xp_to_next_level"
        ],
        "additionalProperties": false
      },
      "levels": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "level": {
              "type": "number"
            },
            "total_xp": {
              "type": "number"
            }
          },
          "required": [
            "level",
            "total_xp"
          ],
          "additionalProperties": false
        }
      },
      "preserved_characters": {
        "type": "number"
      }
    },
    "required": [
      "values",
      "levels",
      "preserved_characters"
    ],
    "additionalProperties": false
  },
  "ProgressionPublishInput": {
    "type": "object",
    "properties": {
      "rule": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "linear"
                ]
              },
              "cost": {
                "type": "number"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "cost"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "progressive"
                ]
              },
              "base": {
                "type": "number"
              },
              "increment": {
                "type": "number"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "base",
              "increment"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "custom"
                ]
              },
              "thresholds": {
                "type": "array",
                "items": {
                  "type": "number"
                }
              },
              "extrapolate": {
                "type": "boolean"
              },
              "max_level": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "thresholds"
            ],
            "additionalProperties": false
          }
        ]
      },
      "expected_revision": {
        "type": "number"
      },
      "application": {
        "type": "string",
        "enum": [
          "new_characters"
        ]
      }
    },
    "required": [
      "rule",
      "expected_revision",
      "application"
    ],
    "additionalProperties": false
  },
  "MilestoneChoice": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "attributes": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "number"
        }
      },
      "resources": {
        "type": "object",
        "properties": {},
        "additionalProperties": {
          "type": "number"
        }
      },
      "ability_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "SheetMilestone": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "level": {
        "type": "number"
      },
      "requires_approval": {
        "type": "boolean"
      },
      "after": {
        "type": "object",
        "properties": {
          "milestone_key": {
            "type": "string"
          },
          "choice_key": {
            "type": "string"
          }
        },
        "required": [
          "milestone_key",
          "choice_key"
        ],
        "additionalProperties": false
      },
      "choices": {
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
            "attributes": {
              "type": "object",
              "properties": {},
              "additionalProperties": {
                "type": "number"
              }
            },
            "resources": {
              "type": "object",
              "properties": {},
              "additionalProperties": {
                "type": "number"
              }
            },
            "ability_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "key",
      "label",
      "choices"
    ],
    "additionalProperties": false
  },
  "CharacterMilestones": {
    "type": "object",
    "properties": {
      "entries": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "pending",
                "rejected",
                "locked",
                "available",
                "granted"
              ]
            },
            "choice_key": {
              "type": "string"
            }
          },
          "required": [
            "key",
            "status"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "entries"
    ],
    "additionalProperties": false
  },
  "MilestoneReviewQueue": {
    "type": "object",
    "properties": {
      "entries": {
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
            "milestone_key": {
              "type": "string"
            },
            "milestone_label": {
              "type": "string"
            },
            "choice_label": {
              "type": "string"
            }
          },
          "required": [
            "character_id",
            "character_name",
            "milestone_key",
            "milestone_label",
            "choice_label"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "entries"
    ],
    "additionalProperties": false
  },
  "MilestoneDecisionResult": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "pending",
          "rejected",
          "granted"
        ]
      }
    },
    "required": [
      "status"
    ],
    "additionalProperties": false
  },
  "ProgressionCredit": {
    "type": "object",
    "properties": {
      "character_id": {
        "type": "string"
      },
      "source_id": {
        "type": "string"
      },
      "request_id": {
        "type": "string"
      }
    },
    "required": [
      "character_id",
      "source_id",
      "request_id"
    ],
    "additionalProperties": false
  },
  "CharacterSheetFieldType": {
    "type": "string",
    "enum": [
      "number",
      "single_select",
      "short_text",
      "long_text"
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
          "single_select",
          "short_text",
          "long_text"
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
      "default_value": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "number"
          },
          {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        ]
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
  "SheetFieldAccess": {
    "type": "object",
    "properties": {
      "read": {
        "type": "string",
        "enum": [
          "player",
          "master"
        ]
      },
      "write": {
        "type": "string",
        "enum": [
          "player",
          "master",
          "creation",
          "evolution",
          "read_only",
          "action"
        ]
      }
    },
    "required": [
      "read",
      "write"
    ],
    "additionalProperties": false
  },
  "SheetReferenceSource": {
    "type": "string",
    "enum": [
      "actions",
      "effects",
      "resources"
    ]
  },
  "CharacterSheetView": {
    "type": "string",
    "enum": [
      "master",
      "creation",
      "evolution",
      "overview",
      "session"
    ]
  },
  "SheetFieldControl": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "checkbox"
            ]
          }
        },
        "required": [
          "kind"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "repeater"
            ]
          }
        },
        "required": [
          "kind"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "reference",
              "collection"
            ]
          },
          "source": {
            "type": "string",
            "enum": [
              "actions",
              "effects",
              "resources"
            ]
          }
        },
        "required": [
          "kind",
          "source"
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
      },
      "default_value": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "number"
          },
          {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        ]
      },
      "access": {
        "type": "object",
        "properties": {
          "read": {
            "type": "string",
            "enum": [
              "player",
              "master"
            ]
          },
          "write": {
            "type": "string",
            "enum": [
              "player",
              "master",
              "creation",
              "evolution",
              "read_only",
              "action"
            ]
          }
        },
        "required": [
          "read",
          "write"
        ],
        "additionalProperties": false
      },
      "control": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "checkbox"
                ]
              }
            },
            "required": [
              "kind"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "repeater"
                ]
              }
            },
            "required": [
              "kind"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "reference",
                  "collection"
                ]
              },
              "source": {
                "type": "string",
                "enum": [
                  "actions",
                  "effects",
                  "resources"
                ]
              }
            },
            "required": [
              "kind",
              "source"
            ],
            "additionalProperties": false
          }
        ]
      },
      "views": {
        "type": "array",
        "items": {
          "type": "string",
          "enum": [
            "master",
            "creation",
            "evolution",
            "overview",
            "session"
          ]
        }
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
          "default_value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "access": {
            "type": "object",
            "properties": {
              "read": {
                "type": "string",
                "enum": [
                  "player",
                  "master"
                ]
              },
              "write": {
                "type": "string",
                "enum": [
                  "player",
                  "master",
                  "creation",
                  "evolution",
                  "read_only",
                  "action"
                ]
              }
            },
            "required": [
              "read",
              "write"
            ],
            "additionalProperties": false
          },
          "control": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "checkbox"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "repeater"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "reference",
                      "collection"
                    ]
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "actions",
                      "effects",
                      "resources"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "source"
                ],
                "additionalProperties": false
              }
            ]
          },
          "views": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "master",
                "creation",
                "evolution",
                "overview",
                "session"
              ]
            }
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
          "default_value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "access": {
            "type": "object",
            "properties": {
              "read": {
                "type": "string",
                "enum": [
                  "player",
                  "master"
                ]
              },
              "write": {
                "type": "string",
                "enum": [
                  "player",
                  "master",
                  "creation",
                  "evolution",
                  "read_only",
                  "action"
                ]
              }
            },
            "required": [
              "read",
              "write"
            ],
            "additionalProperties": false
          },
          "control": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "checkbox"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "repeater"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "reference",
                      "collection"
                    ]
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "actions",
                      "effects",
                      "resources"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "source"
                ],
                "additionalProperties": false
              }
            ]
          },
          "views": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "master",
                "creation",
                "evolution",
                "overview",
                "session"
              ]
            }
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
          "default_value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "access": {
            "type": "object",
            "properties": {
              "read": {
                "type": "string",
                "enum": [
                  "player",
                  "master"
                ]
              },
              "write": {
                "type": "string",
                "enum": [
                  "player",
                  "master",
                  "creation",
                  "evolution",
                  "read_only",
                  "action"
                ]
              }
            },
            "required": [
              "read",
              "write"
            ],
            "additionalProperties": false
          },
          "control": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "checkbox"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "repeater"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "reference",
                      "collection"
                    ]
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "actions",
                      "effects",
                      "resources"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "source"
                ],
                "additionalProperties": false
              }
            ]
          },
          "views": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "master",
                "creation",
                "evolution",
                "overview",
                "session"
              ]
            }
          },
          "type": {
            "type": "string",
            "enum": [
              "number"
            ]
          },
          "formula": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "number"
                    ]
                  },
                  "value": {
                    "type": "number"
                  }
                },
                "required": [
                  "kind",
                  "value"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "field"
                    ]
                  },
                  "key": {
                    "type": "string"
                  }
                },
                "required": [
                  "kind",
                  "key"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "selection"
                    ]
                  },
                  "key": {
                    "type": "string"
                  },
                  "option": {
                    "type": "string"
                  }
                },
                "required": [
                  "kind",
                  "key",
                  "option"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "condition"
                    ]
                  },
                  "key": {
                    "type": "string"
                  }
                },
                "required": [
                  "kind",
                  "key"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "resource"
                    ]
                  },
                  "key": {
                    "type": "string"
                  },
                  "reference": {
                    "type": "string",
                    "enum": [
                      "resource_current",
                      "resource_max"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "key",
                  "reference"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "progression"
                    ]
                  },
                  "reference": {
                    "type": "string",
                    "enum": [
                      "progression_level",
                      "progression_xp"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "reference"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "modifier"
                    ]
                  },
                  "key": {
                    "type": "string"
                  },
                  "reference": {
                    "type": "string",
                    "enum": [
                      "modifier",
                      "effective"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "key",
                  "reference"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "binary"
                    ]
                  },
                  "operator": {
                    "type": "string",
                    "enum": [
                      "+",
                      "-",
                      "*",
                      "/",
                      "<",
                      "<=",
                      ">",
                      ">=",
                      "==",
                      "!=",
                      "&&",
                      "||"
                    ]
                  },
                  "left": {
                    "$ref": "SheetExpression#"
                  },
                  "right": {
                    "$ref": "SheetExpression#"
                  }
                },
                "required": [
                  "kind",
                  "operator",
                  "left",
                  "right"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "call"
                    ]
                  },
                  "name": {
                    "type": "string",
                    "enum": [
                      "min",
                      "max",
                      "floor",
                      "ceil",
                      "not",
                      "if"
                    ]
                  },
                  "args": {
                    "type": "array",
                    "items": {
                      "$ref": "SheetExpression#"
                    }
                  }
                },
                "required": [
                  "kind",
                  "name",
                  "args"
                ],
                "additionalProperties": false
              }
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
          "default_value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "access": {
            "type": "object",
            "properties": {
              "read": {
                "type": "string",
                "enum": [
                  "player",
                  "master"
                ]
              },
              "write": {
                "type": "string",
                "enum": [
                  "player",
                  "master",
                  "creation",
                  "evolution",
                  "read_only",
                  "action"
                ]
              }
            },
            "required": [
              "read",
              "write"
            ],
            "additionalProperties": false
          },
          "control": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "checkbox"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "repeater"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "reference",
                      "collection"
                    ]
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "actions",
                      "effects",
                      "resources"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "source"
                ],
                "additionalProperties": false
              }
            ]
          },
          "views": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "master",
                "creation",
                "evolution",
                "overview",
                "session"
              ]
            }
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
          "default_value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            ]
          },
          "access": {
            "type": "object",
            "properties": {
              "read": {
                "type": "string",
                "enum": [
                  "player",
                  "master"
                ]
              },
              "write": {
                "type": "string",
                "enum": [
                  "player",
                  "master",
                  "creation",
                  "evolution",
                  "read_only",
                  "action"
                ]
              }
            },
            "required": [
              "read",
              "write"
            ],
            "additionalProperties": false
          },
          "control": {
            "anyOf": [
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "checkbox"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "repeater"
                    ]
                  }
                },
                "required": [
                  "kind"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "properties": {
                  "kind": {
                    "type": "string",
                    "enum": [
                      "reference",
                      "collection"
                    ]
                  },
                  "source": {
                    "type": "string",
                    "enum": [
                      "actions",
                      "effects",
                      "resources"
                    ]
                  }
                },
                "required": [
                  "kind",
                  "source"
                ],
                "additionalProperties": false
              }
            ]
          },
          "views": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "master",
                "creation",
                "evolution",
                "overview",
                "session"
              ]
            }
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
                "default_value": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                },
                "access": {
                  "type": "object",
                  "properties": {
                    "read": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master"
                      ]
                    },
                    "write": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master",
                        "creation",
                        "evolution",
                        "read_only",
                        "action"
                      ]
                    }
                  },
                  "required": [
                    "read",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "control": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "checkbox"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "repeater"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "reference",
                            "collection"
                          ]
                        },
                        "source": {
                          "type": "string",
                          "enum": [
                            "actions",
                            "effects",
                            "resources"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "source"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "views": {
                  "type": "array",
                  "items": {
                    "type": "string",
                    "enum": [
                      "master",
                      "creation",
                      "evolution",
                      "overview",
                      "session"
                    ]
                  }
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
                "default_value": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                },
                "access": {
                  "type": "object",
                  "properties": {
                    "read": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master"
                      ]
                    },
                    "write": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master",
                        "creation",
                        "evolution",
                        "read_only",
                        "action"
                      ]
                    }
                  },
                  "required": [
                    "read",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "control": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "checkbox"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "repeater"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "reference",
                            "collection"
                          ]
                        },
                        "source": {
                          "type": "string",
                          "enum": [
                            "actions",
                            "effects",
                            "resources"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "source"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "views": {
                  "type": "array",
                  "items": {
                    "type": "string",
                    "enum": [
                      "master",
                      "creation",
                      "evolution",
                      "overview",
                      "session"
                    ]
                  }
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
                "default_value": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                },
                "access": {
                  "type": "object",
                  "properties": {
                    "read": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master"
                      ]
                    },
                    "write": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master",
                        "creation",
                        "evolution",
                        "read_only",
                        "action"
                      ]
                    }
                  },
                  "required": [
                    "read",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "control": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "checkbox"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "repeater"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "reference",
                            "collection"
                          ]
                        },
                        "source": {
                          "type": "string",
                          "enum": [
                            "actions",
                            "effects",
                            "resources"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "source"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "views": {
                  "type": "array",
                  "items": {
                    "type": "string",
                    "enum": [
                      "master",
                      "creation",
                      "evolution",
                      "overview",
                      "session"
                    ]
                  }
                },
                "type": {
                  "type": "string",
                  "enum": [
                    "number"
                  ]
                },
                "formula": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "number"
                          ]
                        },
                        "value": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "value"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "field"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "selection"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "option": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "option"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "condition"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "resource"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "resource_current",
                            "resource_max"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "progression"
                          ]
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "progression_level",
                            "progression_xp"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "modifier"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "modifier",
                            "effective"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "binary"
                          ]
                        },
                        "operator": {
                          "type": "string",
                          "enum": [
                            "+",
                            "-",
                            "*",
                            "/",
                            "<",
                            "<=",
                            ">",
                            ">=",
                            "==",
                            "!=",
                            "&&",
                            "||"
                          ]
                        },
                        "left": {
                          "$ref": "SheetExpression#"
                        },
                        "right": {
                          "$ref": "SheetExpression#"
                        }
                      },
                      "required": [
                        "kind",
                        "operator",
                        "left",
                        "right"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "call"
                          ]
                        },
                        "name": {
                          "type": "string",
                          "enum": [
                            "min",
                            "max",
                            "floor",
                            "ceil",
                            "not",
                            "if"
                          ]
                        },
                        "args": {
                          "type": "array",
                          "items": {
                            "$ref": "SheetExpression#"
                          }
                        }
                      },
                      "required": [
                        "kind",
                        "name",
                        "args"
                      ],
                      "additionalProperties": false
                    }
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
                "default_value": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                },
                "access": {
                  "type": "object",
                  "properties": {
                    "read": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master"
                      ]
                    },
                    "write": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master",
                        "creation",
                        "evolution",
                        "read_only",
                        "action"
                      ]
                    }
                  },
                  "required": [
                    "read",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "control": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "checkbox"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "repeater"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "reference",
                            "collection"
                          ]
                        },
                        "source": {
                          "type": "string",
                          "enum": [
                            "actions",
                            "effects",
                            "resources"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "source"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "views": {
                  "type": "array",
                  "items": {
                    "type": "string",
                    "enum": [
                      "master",
                      "creation",
                      "evolution",
                      "overview",
                      "session"
                    ]
                  }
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
                "default_value": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  ]
                },
                "access": {
                  "type": "object",
                  "properties": {
                    "read": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master"
                      ]
                    },
                    "write": {
                      "type": "string",
                      "enum": [
                        "player",
                        "master",
                        "creation",
                        "evolution",
                        "read_only",
                        "action"
                      ]
                    }
                  },
                  "required": [
                    "read",
                    "write"
                  ],
                  "additionalProperties": false
                },
                "control": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "checkbox"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "repeater"
                          ]
                        }
                      },
                      "required": [
                        "kind"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "reference",
                            "collection"
                          ]
                        },
                        "source": {
                          "type": "string",
                          "enum": [
                            "actions",
                            "effects",
                            "resources"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "source"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "views": {
                  "type": "array",
                  "items": {
                    "type": "string",
                    "enum": [
                      "master",
                      "creation",
                      "evolution",
                      "overview",
                      "session"
                    ]
                  }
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
  "SheetResourceRecovery": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "fixed"
            ]
          },
          "amount": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "amount"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "full"
            ]
          }
        },
        "required": [
          "mode"
        ],
        "additionalProperties": false
      }
    ]
  },
  "CharacterResourceOperation": {
    "type": "string",
    "enum": [
      "spend",
      "recover"
    ]
  },
  "SheetResourceDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "minimum": {
        "type": "number"
      },
      "initial": {
        "type": "number"
      },
      "maximum": {
        "type": "number"
      },
      "maximum_formula": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "number"
                ]
              },
              "value": {
                "type": "number"
              }
            },
            "required": [
              "kind",
              "value"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "field"
                ]
              },
              "key": {
                "type": "string"
              }
            },
            "required": [
              "kind",
              "key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "selection"
                ]
              },
              "key": {
                "type": "string"
              },
              "option": {
                "type": "string"
              }
            },
            "required": [
              "kind",
              "key",
              "option"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "condition"
                ]
              },
              "key": {
                "type": "string"
              }
            },
            "required": [
              "kind",
              "key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "resource"
                ]
              },
              "key": {
                "type": "string"
              },
              "reference": {
                "type": "string",
                "enum": [
                  "resource_current",
                  "resource_max"
                ]
              }
            },
            "required": [
              "kind",
              "key",
              "reference"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "progression"
                ]
              },
              "reference": {
                "type": "string",
                "enum": [
                  "progression_level",
                  "progression_xp"
                ]
              }
            },
            "required": [
              "kind",
              "reference"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "modifier"
                ]
              },
              "key": {
                "type": "string"
              },
              "reference": {
                "type": "string",
                "enum": [
                  "modifier",
                  "effective"
                ]
              }
            },
            "required": [
              "kind",
              "key",
              "reference"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "binary"
                ]
              },
              "operator": {
                "type": "string",
                "enum": [
                  "+",
                  "-",
                  "*",
                  "/",
                  "<",
                  "<=",
                  ">",
                  ">=",
                  "==",
                  "!=",
                  "&&",
                  "||"
                ]
              },
              "left": {
                "$ref": "SheetExpression#"
              },
              "right": {
                "$ref": "SheetExpression#"
              }
            },
            "required": [
              "kind",
              "operator",
              "left",
              "right"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "call"
                ]
              },
              "name": {
                "type": "string",
                "enum": [
                  "min",
                  "max",
                  "floor",
                  "ceil",
                  "not",
                  "if"
                ]
              },
              "args": {
                "type": "array",
                "items": {
                  "$ref": "SheetExpression#"
                }
              }
            },
            "required": [
              "kind",
              "name",
              "args"
            ],
            "additionalProperties": false
          }
        ]
      },
      "edit_mode": {
        "type": "string",
        "enum": [
          "player",
          "system_owner"
        ]
      },
      "spend_amount": {
        "type": "number"
      },
      "recovery": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "fixed"
                ]
              },
              "amount": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "amount"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "full"
                ]
              }
            },
            "required": [
              "mode"
            ],
            "additionalProperties": false
          }
        ]
      },
      "rest_recovery": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "fixed"
                ]
              },
              "amount": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "amount"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "full"
                ]
              }
            },
            "required": [
              "mode"
            ],
            "additionalProperties": false
          }
        ]
      }
    },
    "required": [
      "key",
      "label",
      "minimum",
      "initial",
      "maximum",
      "edit_mode"
    ],
    "additionalProperties": false
  },
  "CharacterResource": {
    "type": "object",
    "properties": {
      "current": {
        "type": "number"
      },
      "revision": {
        "type": "number"
      },
      "can_edit": {
        "type": "boolean"
      },
      "minimum": {
        "type": "number"
      },
      "maximum": {
        "type": "number"
      },
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "edit_mode": {
        "type": "string",
        "enum": [
          "player",
          "system_owner"
        ]
      },
      "spend_amount": {
        "type": "number"
      },
      "initial": {
        "type": "number"
      },
      "recovery": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "fixed"
                ]
              },
              "amount": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "amount"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "full"
                ]
              }
            },
            "required": [
              "mode"
            ],
            "additionalProperties": false
          }
        ]
      },
      "rest_recovery": {
        "anyOf": [
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "fixed"
                ]
              },
              "amount": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "amount"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "full"
                ]
              }
            },
            "required": [
              "mode"
            ],
            "additionalProperties": false
          }
        ]
      }
    },
    "required": [
      "current",
      "revision",
      "can_edit",
      "minimum",
      "maximum",
      "key",
      "label",
      "edit_mode",
      "initial"
    ],
    "additionalProperties": false
  },
  "CharacterResources": {
    "type": "object",
    "properties": {
      "resources": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "current": {
              "type": "number"
            },
            "revision": {
              "type": "number"
            },
            "can_edit": {
              "type": "boolean"
            },
            "minimum": {
              "type": "number"
            },
            "maximum": {
              "type": "number"
            },
            "key": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "edit_mode": {
              "type": "string",
              "enum": [
                "player",
                "system_owner"
              ]
            },
            "spend_amount": {
              "type": "number"
            },
            "initial": {
              "type": "number"
            },
            "recovery": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "fixed"
                      ]
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "full"
                      ]
                    }
                  },
                  "required": [
                    "mode"
                  ],
                  "additionalProperties": false
                }
              ]
            },
            "rest_recovery": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "fixed"
                      ]
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "full"
                      ]
                    }
                  },
                  "required": [
                    "mode"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "required": [
            "current",
            "revision",
            "can_edit",
            "minimum",
            "maximum",
            "key",
            "label",
            "edit_mode",
            "initial"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "resources"
    ],
    "additionalProperties": false
  },
  "CharacterResourceUpdate": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "value": {
            "type": "number"
          },
          "expected_revision": {
            "type": "number"
          }
        },
        "required": [
          "value",
          "expected_revision"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "operation": {
            "type": "string",
            "enum": [
              "spend",
              "recover"
            ]
          },
          "expected_revision": {
            "type": "number"
          }
        },
        "required": [
          "operation",
          "expected_revision"
        ],
        "additionalProperties": false
      }
    ]
  },
  "SheetModifierDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "target_key": {
        "type": "string"
      },
      "amount": {
        "type": "number"
      }
    },
    "required": [
      "key",
      "label",
      "target_key",
      "amount"
    ],
    "additionalProperties": false
  },
  "SheetResourceThresholdTrigger": {
    "type": "object",
    "properties": {
      "event": {
        "type": "string",
        "enum": [
          "resource_threshold"
        ]
      },
      "resource_key": {
        "type": "string"
      },
      "direction": {
        "type": "string",
        "enum": [
          "at_or_below",
          "at_or_above"
        ]
      },
      "threshold": {
        "type": "number"
      }
    },
    "required": [
      "event",
      "resource_key",
      "direction",
      "threshold"
    ],
    "additionalProperties": false
  },
  "SheetAttributeThresholdTrigger": {
    "type": "object",
    "properties": {
      "event": {
        "type": "string",
        "enum": [
          "attribute_threshold"
        ]
      },
      "attribute_key": {
        "type": "string"
      },
      "direction": {
        "type": "string",
        "enum": [
          "at_or_below",
          "at_or_above"
        ]
      },
      "threshold": {
        "type": "number"
      }
    },
    "required": [
      "event",
      "attribute_key",
      "direction",
      "threshold"
    ],
    "additionalProperties": false
  },
  "SheetActionUsedTrigger": {
    "type": "object",
    "properties": {
      "event": {
        "type": "string",
        "enum": [
          "action_used"
        ]
      },
      "action_key": {
        "type": "string"
      }
    },
    "required": [
      "event",
      "action_key"
    ],
    "additionalProperties": false
  },
  "SheetRuleEventDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "SheetCustomEventTrigger": {
    "type": "object",
    "properties": {
      "event": {
        "type": "string",
        "enum": [
          "custom_event"
        ]
      },
      "event_key": {
        "type": "string"
      }
    },
    "required": [
      "event",
      "event_key"
    ],
    "additionalProperties": false
  },
  "SheetEquipmentTrigger": {
    "type": "object",
    "properties": {
      "event": {
        "type": "string",
        "enum": [
          "equipment_changed"
        ]
      },
      "operation": {
        "type": "string",
        "enum": [
          "equip",
          "unequip"
        ]
      },
      "slot_key": {
        "type": "string"
      }
    },
    "required": [
      "event",
      "operation"
    ],
    "additionalProperties": false
  },
  "SheetEffectDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "modifier": {
        "type": "object",
        "properties": {
          "target_key": {
            "type": "string"
          },
          "amount": {
            "type": "number"
          }
        },
        "required": [
          "target_key",
          "amount"
        ],
        "additionalProperties": false
      },
      "duration_minutes": {
        "type": "number"
      },
      "expires_on_event": {
        "type": "string"
      },
      "combat_duration": {
        "type": "object",
        "properties": {
          "unit": {
            "type": "string",
            "enum": [
              "turn",
              "round"
            ]
          },
          "count": {
            "type": "number"
          }
        },
        "required": [
          "unit",
          "count"
        ],
        "additionalProperties": false
      },
      "activate_on": {
        "anyOf": [
          {
            "type": "string",
            "enum": [
              "level_up"
            ]
          },
          {
            "type": "string",
            "enum": [
              "rest"
            ]
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "resource_threshold"
                ]
              },
              "resource_key": {
                "type": "string"
              },
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "event",
              "resource_key",
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "attribute_threshold"
                ]
              },
              "attribute_key": {
                "type": "string"
              },
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "event",
              "attribute_key",
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "action_used"
                ]
              },
              "action_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "action_key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "custom_event"
                ]
              },
              "event_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "event_key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "equipment_changed"
                ]
              },
              "operation": {
                "type": "string",
                "enum": [
                  "equip",
                  "unequip"
                ]
              },
              "slot_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "operation"
            ],
            "additionalProperties": false
          }
        ]
      }
    },
    "required": [
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "CharacterEffect": {
    "type": "object",
    "properties": {
      "active": {
        "type": "boolean"
      },
      "revision": {
        "type": "number"
      },
      "expires_at": {
        "type": "string",
        "nullable": true
      },
      "remaining_steps": {
        "type": "number",
        "nullable": true
      },
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "modifier": {
        "type": "object",
        "properties": {
          "target_key": {
            "type": "string"
          },
          "amount": {
            "type": "number"
          }
        },
        "required": [
          "target_key",
          "amount"
        ],
        "additionalProperties": false
      },
      "duration_minutes": {
        "type": "number"
      },
      "expires_on_event": {
        "type": "string"
      },
      "combat_duration": {
        "type": "object",
        "properties": {
          "unit": {
            "type": "string",
            "enum": [
              "turn",
              "round"
            ]
          },
          "count": {
            "type": "number"
          }
        },
        "required": [
          "unit",
          "count"
        ],
        "additionalProperties": false
      },
      "activate_on": {
        "anyOf": [
          {
            "type": "string",
            "enum": [
              "level_up"
            ]
          },
          {
            "type": "string",
            "enum": [
              "rest"
            ]
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "resource_threshold"
                ]
              },
              "resource_key": {
                "type": "string"
              },
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "event",
              "resource_key",
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "attribute_threshold"
                ]
              },
              "attribute_key": {
                "type": "string"
              },
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "event",
              "attribute_key",
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "action_used"
                ]
              },
              "action_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "action_key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "custom_event"
                ]
              },
              "event_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "event_key"
            ],
            "additionalProperties": false
          },
          {
            "type": "object",
            "properties": {
              "event": {
                "type": "string",
                "enum": [
                  "equipment_changed"
                ]
              },
              "operation": {
                "type": "string",
                "enum": [
                  "equip",
                  "unequip"
                ]
              },
              "slot_key": {
                "type": "string"
              }
            },
            "required": [
              "event",
              "operation"
            ],
            "additionalProperties": false
          }
        ]
      }
    },
    "required": [
      "active",
      "revision",
      "expires_at",
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "CharacterEffects": {
    "type": "object",
    "properties": {
      "effects": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "active": {
              "type": "boolean"
            },
            "revision": {
              "type": "number"
            },
            "expires_at": {
              "type": "string",
              "nullable": true
            },
            "remaining_steps": {
              "type": "number",
              "nullable": true
            },
            "key": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "description": {
              "type": "string"
            },
            "modifier": {
              "type": "object",
              "properties": {
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            },
            "duration_minutes": {
              "type": "number"
            },
            "expires_on_event": {
              "type": "string"
            },
            "combat_duration": {
              "type": "object",
              "properties": {
                "unit": {
                  "type": "string",
                  "enum": [
                    "turn",
                    "round"
                  ]
                },
                "count": {
                  "type": "number"
                }
              },
              "required": [
                "unit",
                "count"
              ],
              "additionalProperties": false
            },
            "activate_on": {
              "anyOf": [
                {
                  "type": "string",
                  "enum": [
                    "level_up"
                  ]
                },
                {
                  "type": "string",
                  "enum": [
                    "rest"
                  ]
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "resource_threshold"
                      ]
                    },
                    "resource_key": {
                      "type": "string"
                    },
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "event",
                    "resource_key",
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "attribute_threshold"
                      ]
                    },
                    "attribute_key": {
                      "type": "string"
                    },
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "event",
                    "attribute_key",
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "action_used"
                      ]
                    },
                    "action_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "action_key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "custom_event"
                      ]
                    },
                    "event_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "event_key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "equipment_changed"
                      ]
                    },
                    "operation": {
                      "type": "string",
                      "enum": [
                        "equip",
                        "unequip"
                      ]
                    },
                    "slot_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "operation"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "required": [
            "active",
            "revision",
            "expires_at",
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "rule_events": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "label": {
              "type": "string"
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "can_edit": {
        "type": "boolean"
      },
      "refresh_after_ms": {
        "type": "number",
        "nullable": true
      },
      "expiry_blocked": {
        "type": "boolean"
      }
    },
    "required": [
      "effects",
      "can_edit",
      "refresh_after_ms",
      "expiry_blocked"
    ],
    "additionalProperties": false
  },
  "CharacterEffectUpdate": {
    "type": "object",
    "properties": {
      "active": {
        "type": "boolean"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "active",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CharacterRuleEventRequest": {
    "type": "object",
    "properties": {
      "event_key": {
        "type": "string"
      },
      "request_id": {
        "type": "string"
      }
    },
    "required": [
      "event_key",
      "request_id"
    ],
    "additionalProperties": false
  },
  "CharacterRuleEventResult": {
    "type": "object",
    "properties": {
      "event_key": {
        "type": "string"
      },
      "activated": {
        "type": "boolean"
      },
      "expired": {
        "type": "number"
      }
    },
    "required": [
      "event_key",
      "activated",
      "expired"
    ],
    "additionalProperties": false
  },
  "CharacterBaseAttributeUpdate": {
    "type": "object",
    "properties": {
      "value": {
        "type": "number"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "value",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CharacterSheetFieldUpdate": {
    "type": "object",
    "properties": {
      "value": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "number"
          },
          {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        ],
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "value",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "CharacterBaseAttributeResult": {
    "type": "object",
    "properties": {
      "sheet_revision": {
        "type": "number"
      }
    },
    "required": [
      "sheet_revision"
    ],
    "additionalProperties": false
  },
  "CharacterRestRequest": {
    "type": "object",
    "properties": {
      "request_id": {
        "type": "string"
      }
    },
    "required": [
      "request_id"
    ],
    "additionalProperties": false
  },
  "CharacterRestResult": {
    "type": "object",
    "properties": {
      "applied": {
        "type": "boolean"
      },
      "resources_recovered": {
        "type": "number"
      },
      "actions_restored": {
        "type": "number"
      }
    },
    "required": [
      "applied",
      "resources_recovered",
      "actions_restored"
    ],
    "additionalProperties": false
  },
  "SheetActionRollKeep": {
    "type": "object",
    "properties": {
      "mode": {
        "type": "string",
        "enum": [
          "highest",
          "lowest"
        ]
      },
      "count": {
        "type": "number"
      }
    },
    "required": [
      "mode",
      "count"
    ],
    "additionalProperties": false
  },
  "SheetActionReroll": {
    "type": "object",
    "properties": {
      "direction": {
        "type": "string",
        "enum": [
          "at_or_below",
          "at_or_above"
        ]
      },
      "threshold": {
        "type": "number"
      }
    },
    "required": [
      "direction",
      "threshold"
    ],
    "additionalProperties": false
  },
  "SheetActionCritical": {
    "type": "object",
    "properties": {
      "success_at_or_above": {
        "type": "number"
      },
      "failure_at_or_below": {
        "type": "number"
      }
    },
    "additionalProperties": false
  },
  "SheetActionCriticalResult": {
    "type": "string",
    "enum": [
      "success",
      "none",
      "failure",
      "both"
    ]
  },
  "SheetActionOutcomeEffects": {
    "type": "object",
    "properties": {
      "success": {
        "type": "string"
      },
      "failure": {
        "type": "string"
      }
    },
    "additionalProperties": false
  },
  "SheetActionRoll": {
    "type": "object",
    "properties": {
      "faces": {
        "type": "number"
      },
      "quantity": {
        "type": "number"
      },
      "modifier": {
        "type": "number"
      },
      "attribute_key": {
        "type": "string"
      },
      "keep": {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "highest",
              "lowest"
            ]
          },
          "count": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "count"
        ],
        "additionalProperties": false
      },
      "reroll": {
        "type": "object",
        "properties": {
          "direction": {
            "type": "string",
            "enum": [
              "at_or_below",
              "at_or_above"
            ]
          },
          "threshold": {
            "type": "number"
          }
        },
        "required": [
          "direction",
          "threshold"
        ],
        "additionalProperties": false
      },
      "critical": {
        "type": "object",
        "properties": {
          "success_at_or_above": {
            "type": "number"
          },
          "failure_at_or_below": {
            "type": "number"
          }
        },
        "additionalProperties": false
      },
      "difficulty": {
        "type": "number"
      },
      "outcome_effects": {
        "type": "object",
        "properties": {
          "success": {
            "type": "string"
          },
          "failure": {
            "type": "string"
          }
        },
        "additionalProperties": false
      }
    },
    "required": [
      "faces",
      "quantity",
      "modifier"
    ],
    "additionalProperties": false
  },
  "CharacterActionRollResult": {
    "type": "object",
    "properties": {
      "rolls": {
        "type": "array",
        "items": {
          "type": "number"
        }
      },
      "kept": {
        "type": "array",
        "items": {
          "type": "number"
        }
      },
      "replacements": {
        "type": "array",
        "items": {
          "type": "number",
          "nullable": true
        }
      },
      "critical_result": {
        "type": "string",
        "enum": [
          "success",
          "none",
          "failure",
          "both"
        ]
      },
      "outcome": {
        "type": "string",
        "enum": [
          "success",
          "failure"
        ]
      },
      "applied_effect_key": {
        "type": "string"
      },
      "total": {
        "type": "number"
      },
      "attribute_modifier": {
        "type": "number"
      },
      "faces": {
        "type": "number"
      },
      "quantity": {
        "type": "number"
      },
      "modifier": {
        "type": "number"
      },
      "attribute_key": {
        "type": "string"
      },
      "keep": {
        "type": "object",
        "properties": {
          "mode": {
            "type": "string",
            "enum": [
              "highest",
              "lowest"
            ]
          },
          "count": {
            "type": "number"
          }
        },
        "required": [
          "mode",
          "count"
        ],
        "additionalProperties": false
      },
      "reroll": {
        "type": "object",
        "properties": {
          "direction": {
            "type": "string",
            "enum": [
              "at_or_below",
              "at_or_above"
            ]
          },
          "threshold": {
            "type": "number"
          }
        },
        "required": [
          "direction",
          "threshold"
        ],
        "additionalProperties": false
      },
      "critical": {
        "type": "object",
        "properties": {
          "success_at_or_above": {
            "type": "number"
          },
          "failure_at_or_below": {
            "type": "number"
          }
        },
        "additionalProperties": false
      },
      "difficulty": {
        "type": "number"
      },
      "outcome_effects": {
        "type": "object",
        "properties": {
          "success": {
            "type": "string"
          },
          "failure": {
            "type": "string"
          }
        },
        "additionalProperties": false
      }
    },
    "required": [
      "rolls",
      "total",
      "faces",
      "quantity",
      "modifier"
    ],
    "additionalProperties": false
  },
  "SheetPrerequisite": {
    "anyOf": [
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "level"
            ]
          },
          "minimum": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "minimum"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "attribute"
            ]
          },
          "field_key": {
            "type": "string"
          },
          "minimum": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "field_key",
          "minimum"
        ],
        "additionalProperties": false
      },
      {
        "type": "object",
        "properties": {
          "kind": {
            "type": "string",
            "enum": [
              "choice"
            ]
          },
          "field_key": {
            "type": "string"
          },
          "value": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "field_key",
          "value"
        ],
        "additionalProperties": false
      }
    ]
  },
  "SheetActionDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "resource_key": {
        "type": "string"
      },
      "uses_per_rest": {
        "type": "number"
      },
      "recharge_minutes": {
        "type": "number"
      },
      "requires_target": {
        "type": "boolean"
      },
      "roll": {
        "type": "object",
        "properties": {
          "faces": {
            "type": "number"
          },
          "quantity": {
            "type": "number"
          },
          "modifier": {
            "type": "number"
          },
          "attribute_key": {
            "type": "string"
          },
          "keep": {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "highest",
                  "lowest"
                ]
              },
              "count": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "count"
            ],
            "additionalProperties": false
          },
          "reroll": {
            "type": "object",
            "properties": {
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          "critical": {
            "type": "object",
            "properties": {
              "success_at_or_above": {
                "type": "number"
              },
              "failure_at_or_below": {
                "type": "number"
              }
            },
            "additionalProperties": false
          },
          "difficulty": {
            "type": "number"
          },
          "outcome_effects": {
            "type": "object",
            "properties": {
              "success": {
                "type": "string"
              },
              "failure": {
                "type": "string"
              }
            },
            "additionalProperties": false
          }
        },
        "required": [
          "faces",
          "quantity",
          "modifier"
        ],
        "additionalProperties": false
      },
      "field_change": {
        "type": "object",
        "properties": {
          "key": {
            "type": "string"
          },
          "delta": {
            "type": "number"
          }
        },
        "required": [
          "key",
          "delta"
        ],
        "additionalProperties": false
      },
      "prerequisites": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "level"
                  ]
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "attribute"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "field_key",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "choice"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                }
              },
              "required": [
                "kind",
                "field_key",
                "value"
              ],
              "additionalProperties": false
            }
          ]
        }
      }
    },
    "required": [
      "key",
      "label"
    ],
    "additionalProperties": false
  },
  "CharacterActionRequest": {
    "type": "object",
    "properties": {
      "request_id": {
        "type": "string"
      },
      "target": {
        "type": "object",
        "properties": {
          "table_id": {
            "type": "string"
          },
          "character_id": {
            "type": "string"
          }
        },
        "required": [
          "table_id",
          "character_id"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "request_id"
    ],
    "additionalProperties": false
  },
  "CharacterActionResult": {
    "type": "object",
    "properties": {
      "action_key": {
        "type": "string"
      },
      "cost": {
        "type": "number"
      },
      "target": {
        "type": "object",
        "properties": {
          "character_id": {
            "type": "string"
          },
          "character_name": {
            "type": "string"
          }
        },
        "required": [
          "character_id",
          "character_name"
        ],
        "additionalProperties": false
      },
      "roll": {
        "type": "object",
        "properties": {
          "rolls": {
            "type": "array",
            "items": {
              "type": "number"
            }
          },
          "kept": {
            "type": "array",
            "items": {
              "type": "number"
            }
          },
          "replacements": {
            "type": "array",
            "items": {
              "type": "number",
              "nullable": true
            }
          },
          "critical_result": {
            "type": "string",
            "enum": [
              "success",
              "none",
              "failure",
              "both"
            ]
          },
          "outcome": {
            "type": "string",
            "enum": [
              "success",
              "failure"
            ]
          },
          "applied_effect_key": {
            "type": "string"
          },
          "total": {
            "type": "number"
          },
          "attribute_modifier": {
            "type": "number"
          },
          "faces": {
            "type": "number"
          },
          "quantity": {
            "type": "number"
          },
          "modifier": {
            "type": "number"
          },
          "attribute_key": {
            "type": "string"
          },
          "keep": {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "highest",
                  "lowest"
                ]
              },
              "count": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "count"
            ],
            "additionalProperties": false
          },
          "reroll": {
            "type": "object",
            "properties": {
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          "critical": {
            "type": "object",
            "properties": {
              "success_at_or_above": {
                "type": "number"
              },
              "failure_at_or_below": {
                "type": "number"
              }
            },
            "additionalProperties": false
          },
          "difficulty": {
            "type": "number"
          },
          "outcome_effects": {
            "type": "object",
            "properties": {
              "success": {
                "type": "string"
              },
              "failure": {
                "type": "string"
              }
            },
            "additionalProperties": false
          }
        },
        "required": [
          "rolls",
          "total",
          "faces",
          "quantity",
          "modifier"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "action_key",
      "cost"
    ],
    "additionalProperties": false
  },
  "CharacterActionExecution": {
    "type": "object",
    "properties": {
      "request_id": {
        "type": "string"
      },
      "executed_at": {
        "type": "string"
      },
      "action_key": {
        "type": "string"
      },
      "cost": {
        "type": "number"
      },
      "target": {
        "type": "object",
        "properties": {
          "character_id": {
            "type": "string"
          },
          "character_name": {
            "type": "string"
          }
        },
        "required": [
          "character_id",
          "character_name"
        ],
        "additionalProperties": false
      },
      "roll": {
        "type": "object",
        "properties": {
          "rolls": {
            "type": "array",
            "items": {
              "type": "number"
            }
          },
          "kept": {
            "type": "array",
            "items": {
              "type": "number"
            }
          },
          "replacements": {
            "type": "array",
            "items": {
              "type": "number",
              "nullable": true
            }
          },
          "critical_result": {
            "type": "string",
            "enum": [
              "success",
              "none",
              "failure",
              "both"
            ]
          },
          "outcome": {
            "type": "string",
            "enum": [
              "success",
              "failure"
            ]
          },
          "applied_effect_key": {
            "type": "string"
          },
          "total": {
            "type": "number"
          },
          "attribute_modifier": {
            "type": "number"
          },
          "faces": {
            "type": "number"
          },
          "quantity": {
            "type": "number"
          },
          "modifier": {
            "type": "number"
          },
          "attribute_key": {
            "type": "string"
          },
          "keep": {
            "type": "object",
            "properties": {
              "mode": {
                "type": "string",
                "enum": [
                  "highest",
                  "lowest"
                ]
              },
              "count": {
                "type": "number"
              }
            },
            "required": [
              "mode",
              "count"
            ],
            "additionalProperties": false
          },
          "reroll": {
            "type": "object",
            "properties": {
              "direction": {
                "type": "string",
                "enum": [
                  "at_or_below",
                  "at_or_above"
                ]
              },
              "threshold": {
                "type": "number"
              }
            },
            "required": [
              "direction",
              "threshold"
            ],
            "additionalProperties": false
          },
          "critical": {
            "type": "object",
            "properties": {
              "success_at_or_above": {
                "type": "number"
              },
              "failure_at_or_below": {
                "type": "number"
              }
            },
            "additionalProperties": false
          },
          "difficulty": {
            "type": "number"
          },
          "outcome_effects": {
            "type": "object",
            "properties": {
              "success": {
                "type": "string"
              },
              "failure": {
                "type": "string"
              }
            },
            "additionalProperties": false
          }
        },
        "required": [
          "rolls",
          "total",
          "faces",
          "quantity",
          "modifier"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "request_id",
      "executed_at",
      "action_key",
      "cost"
    ],
    "additionalProperties": false
  },
  "CharacterActionHistory": {
    "type": "object",
    "properties": {
      "executions": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "request_id": {
              "type": "string"
            },
            "executed_at": {
              "type": "string"
            },
            "action_key": {
              "type": "string"
            },
            "cost": {
              "type": "number"
            },
            "target": {
              "type": "object",
              "properties": {
                "character_id": {
                  "type": "string"
                },
                "character_name": {
                  "type": "string"
                }
              },
              "required": [
                "character_id",
                "character_name"
              ],
              "additionalProperties": false
            },
            "roll": {
              "type": "object",
              "properties": {
                "rolls": {
                  "type": "array",
                  "items": {
                    "type": "number"
                  }
                },
                "kept": {
                  "type": "array",
                  "items": {
                    "type": "number"
                  }
                },
                "replacements": {
                  "type": "array",
                  "items": {
                    "type": "number",
                    "nullable": true
                  }
                },
                "critical_result": {
                  "type": "string",
                  "enum": [
                    "success",
                    "none",
                    "failure",
                    "both"
                  ]
                },
                "outcome": {
                  "type": "string",
                  "enum": [
                    "success",
                    "failure"
                  ]
                },
                "applied_effect_key": {
                  "type": "string"
                },
                "total": {
                  "type": "number"
                },
                "attribute_modifier": {
                  "type": "number"
                },
                "faces": {
                  "type": "number"
                },
                "quantity": {
                  "type": "number"
                },
                "modifier": {
                  "type": "number"
                },
                "attribute_key": {
                  "type": "string"
                },
                "keep": {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "highest",
                        "lowest"
                      ]
                    },
                    "count": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "count"
                  ],
                  "additionalProperties": false
                },
                "reroll": {
                  "type": "object",
                  "properties": {
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                "critical": {
                  "type": "object",
                  "properties": {
                    "success_at_or_above": {
                      "type": "number"
                    },
                    "failure_at_or_below": {
                      "type": "number"
                    }
                  },
                  "additionalProperties": false
                },
                "difficulty": {
                  "type": "number"
                },
                "outcome_effects": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "string"
                    },
                    "failure": {
                      "type": "string"
                    }
                  },
                  "additionalProperties": false
                }
              },
              "required": [
                "rolls",
                "total",
                "faces",
                "quantity",
                "modifier"
              ],
              "additionalProperties": false
            }
          },
          "required": [
            "request_id",
            "executed_at",
            "action_key",
            "cost"
          ],
          "additionalProperties": false
        }
      },
      "next_cursor": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "executions",
      "next_cursor"
    ],
    "additionalProperties": false
  },
  "CharacterActionUses": {
    "type": "object",
    "properties": {
      "actions": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "remaining": {
              "type": "number"
            },
            "recharges_at": {
              "type": "string"
            },
            "recharge_remaining_seconds": {
              "type": "number"
            }
          },
          "required": [
            "key",
            "remaining"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "actions"
    ],
    "additionalProperties": false
  },
  "SheetAbilityDefinition": {
    "type": "object",
    "properties": {
      "key": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "action_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "grant_on_creation": {
        "type": "boolean"
      },
      "prerequisites": {
        "type": "array",
        "items": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "level"
                  ]
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "attribute"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "minimum": {
                  "type": "number"
                }
              },
              "required": [
                "kind",
                "field_key",
                "minimum"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "kind": {
                  "type": "string",
                  "enum": [
                    "choice"
                  ]
                },
                "field_key": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                }
              },
              "required": [
                "kind",
                "field_key",
                "value"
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
      "action_keys"
    ],
    "additionalProperties": false
  },
  "CharacterAbilities": {
    "type": "object",
    "properties": {
      "can_manage": {
        "type": "boolean"
      },
      "abilities": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "active": {
              "type": "boolean"
            },
            "manual": {
              "type": "boolean"
            },
            "eligible": {
              "type": "boolean"
            }
          },
          "required": [
            "key",
            "active",
            "manual"
          ],
          "additionalProperties": false
        }
      },
      "available_action_keys": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "can_manage",
      "abilities",
      "available_action_keys"
    ],
    "additionalProperties": false
  },
  "CharacterAbilityUpdate": {
    "type": "object",
    "properties": {
      "granted": {
        "type": "boolean"
      }
    },
    "required": [
      "granted"
    ],
    "additionalProperties": false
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
                      "default_value": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      },
                      "access": {
                        "type": "object",
                        "properties": {
                          "read": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master"
                            ]
                          },
                          "write": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master",
                              "creation",
                              "evolution",
                              "read_only",
                              "action"
                            ]
                          }
                        },
                        "required": [
                          "read",
                          "write"
                        ],
                        "additionalProperties": false
                      },
                      "control": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "checkbox"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "repeater"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "reference",
                                  "collection"
                                ]
                              },
                              "source": {
                                "type": "string",
                                "enum": [
                                  "actions",
                                  "effects",
                                  "resources"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "source"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      },
                      "views": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "enum": [
                            "master",
                            "creation",
                            "evolution",
                            "overview",
                            "session"
                          ]
                        }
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
                      "default_value": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      },
                      "access": {
                        "type": "object",
                        "properties": {
                          "read": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master"
                            ]
                          },
                          "write": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master",
                              "creation",
                              "evolution",
                              "read_only",
                              "action"
                            ]
                          }
                        },
                        "required": [
                          "read",
                          "write"
                        ],
                        "additionalProperties": false
                      },
                      "control": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "checkbox"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "repeater"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "reference",
                                  "collection"
                                ]
                              },
                              "source": {
                                "type": "string",
                                "enum": [
                                  "actions",
                                  "effects",
                                  "resources"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "source"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      },
                      "views": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "enum": [
                            "master",
                            "creation",
                            "evolution",
                            "overview",
                            "session"
                          ]
                        }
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
                      "default_value": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      },
                      "access": {
                        "type": "object",
                        "properties": {
                          "read": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master"
                            ]
                          },
                          "write": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master",
                              "creation",
                              "evolution",
                              "read_only",
                              "action"
                            ]
                          }
                        },
                        "required": [
                          "read",
                          "write"
                        ],
                        "additionalProperties": false
                      },
                      "control": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "checkbox"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "repeater"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "reference",
                                  "collection"
                                ]
                              },
                              "source": {
                                "type": "string",
                                "enum": [
                                  "actions",
                                  "effects",
                                  "resources"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "source"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      },
                      "views": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "enum": [
                            "master",
                            "creation",
                            "evolution",
                            "overview",
                            "session"
                          ]
                        }
                      },
                      "type": {
                        "type": "string",
                        "enum": [
                          "number"
                        ]
                      },
                      "formula": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "number"
                                ]
                              },
                              "value": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "kind",
                              "value"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "field"
                                ]
                              },
                              "key": {
                                "type": "string"
                              }
                            },
                            "required": [
                              "kind",
                              "key"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "selection"
                                ]
                              },
                              "key": {
                                "type": "string"
                              },
                              "option": {
                                "type": "string"
                              }
                            },
                            "required": [
                              "kind",
                              "key",
                              "option"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "condition"
                                ]
                              },
                              "key": {
                                "type": "string"
                              }
                            },
                            "required": [
                              "kind",
                              "key"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "resource"
                                ]
                              },
                              "key": {
                                "type": "string"
                              },
                              "reference": {
                                "type": "string",
                                "enum": [
                                  "resource_current",
                                  "resource_max"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "key",
                              "reference"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "progression"
                                ]
                              },
                              "reference": {
                                "type": "string",
                                "enum": [
                                  "progression_level",
                                  "progression_xp"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "reference"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "modifier"
                                ]
                              },
                              "key": {
                                "type": "string"
                              },
                              "reference": {
                                "type": "string",
                                "enum": [
                                  "modifier",
                                  "effective"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "key",
                              "reference"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "binary"
                                ]
                              },
                              "operator": {
                                "type": "string",
                                "enum": [
                                  "+",
                                  "-",
                                  "*",
                                  "/",
                                  "<",
                                  "<=",
                                  ">",
                                  ">=",
                                  "==",
                                  "!=",
                                  "&&",
                                  "||"
                                ]
                              },
                              "left": {
                                "$ref": "SheetExpression#"
                              },
                              "right": {
                                "$ref": "SheetExpression#"
                              }
                            },
                            "required": [
                              "kind",
                              "operator",
                              "left",
                              "right"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "call"
                                ]
                              },
                              "name": {
                                "type": "string",
                                "enum": [
                                  "min",
                                  "max",
                                  "floor",
                                  "ceil",
                                  "not",
                                  "if"
                                ]
                              },
                              "args": {
                                "type": "array",
                                "items": {
                                  "$ref": "SheetExpression#"
                                }
                              }
                            },
                            "required": [
                              "kind",
                              "name",
                              "args"
                            ],
                            "additionalProperties": false
                          }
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
                      "default_value": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      },
                      "access": {
                        "type": "object",
                        "properties": {
                          "read": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master"
                            ]
                          },
                          "write": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master",
                              "creation",
                              "evolution",
                              "read_only",
                              "action"
                            ]
                          }
                        },
                        "required": [
                          "read",
                          "write"
                        ],
                        "additionalProperties": false
                      },
                      "control": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "checkbox"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "repeater"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "reference",
                                  "collection"
                                ]
                              },
                              "source": {
                                "type": "string",
                                "enum": [
                                  "actions",
                                  "effects",
                                  "resources"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "source"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      },
                      "views": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "enum": [
                            "master",
                            "creation",
                            "evolution",
                            "overview",
                            "session"
                          ]
                        }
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
                      "default_value": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      },
                      "access": {
                        "type": "object",
                        "properties": {
                          "read": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master"
                            ]
                          },
                          "write": {
                            "type": "string",
                            "enum": [
                              "player",
                              "master",
                              "creation",
                              "evolution",
                              "read_only",
                              "action"
                            ]
                          }
                        },
                        "required": [
                          "read",
                          "write"
                        ],
                        "additionalProperties": false
                      },
                      "control": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "checkbox"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "repeater"
                                ]
                              }
                            },
                            "required": [
                              "kind"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "reference",
                                  "collection"
                                ]
                              },
                              "source": {
                                "type": "string",
                                "enum": [
                                  "actions",
                                  "effects",
                                  "resources"
                                ]
                              }
                            },
                            "required": [
                              "kind",
                              "source"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      },
                      "views": {
                        "type": "array",
                        "items": {
                          "type": "string",
                          "enum": [
                            "master",
                            "creation",
                            "evolution",
                            "overview",
                            "session"
                          ]
                        }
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
      },
      "resources": {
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
            "minimum": {
              "type": "number"
            },
            "initial": {
              "type": "number"
            },
            "maximum": {
              "type": "number"
            },
            "maximum_formula": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "number"
                      ]
                    },
                    "value": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "value"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "field"
                      ]
                    },
                    "key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "selection"
                      ]
                    },
                    "key": {
                      "type": "string"
                    },
                    "option": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "key",
                    "option"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "condition"
                      ]
                    },
                    "key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "resource"
                      ]
                    },
                    "key": {
                      "type": "string"
                    },
                    "reference": {
                      "type": "string",
                      "enum": [
                        "resource_current",
                        "resource_max"
                      ]
                    }
                  },
                  "required": [
                    "kind",
                    "key",
                    "reference"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "progression"
                      ]
                    },
                    "reference": {
                      "type": "string",
                      "enum": [
                        "progression_level",
                        "progression_xp"
                      ]
                    }
                  },
                  "required": [
                    "kind",
                    "reference"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "modifier"
                      ]
                    },
                    "key": {
                      "type": "string"
                    },
                    "reference": {
                      "type": "string",
                      "enum": [
                        "modifier",
                        "effective"
                      ]
                    }
                  },
                  "required": [
                    "kind",
                    "key",
                    "reference"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "binary"
                      ]
                    },
                    "operator": {
                      "type": "string",
                      "enum": [
                        "+",
                        "-",
                        "*",
                        "/",
                        "<",
                        "<=",
                        ">",
                        ">=",
                        "==",
                        "!=",
                        "&&",
                        "||"
                      ]
                    },
                    "left": {
                      "$ref": "SheetExpression#"
                    },
                    "right": {
                      "$ref": "SheetExpression#"
                    }
                  },
                  "required": [
                    "kind",
                    "operator",
                    "left",
                    "right"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "call"
                      ]
                    },
                    "name": {
                      "type": "string",
                      "enum": [
                        "min",
                        "max",
                        "floor",
                        "ceil",
                        "not",
                        "if"
                      ]
                    },
                    "args": {
                      "type": "array",
                      "items": {
                        "$ref": "SheetExpression#"
                      }
                    }
                  },
                  "required": [
                    "kind",
                    "name",
                    "args"
                  ],
                  "additionalProperties": false
                }
              ]
            },
            "edit_mode": {
              "type": "string",
              "enum": [
                "player",
                "system_owner"
              ]
            },
            "spend_amount": {
              "type": "number"
            },
            "recovery": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "fixed"
                      ]
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "full"
                      ]
                    }
                  },
                  "required": [
                    "mode"
                  ],
                  "additionalProperties": false
                }
              ]
            },
            "rest_recovery": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "fixed"
                      ]
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "full"
                      ]
                    }
                  },
                  "required": [
                    "mode"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "required": [
            "key",
            "label",
            "minimum",
            "initial",
            "maximum",
            "edit_mode"
          ],
          "additionalProperties": false
        }
      },
      "modifiers": {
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
            "target_key": {
              "type": "string"
            },
            "amount": {
              "type": "number"
            }
          },
          "required": [
            "key",
            "label",
            "target_key",
            "amount"
          ],
          "additionalProperties": false
        }
      },
      "effects": {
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
            "description": {
              "type": "string"
            },
            "modifier": {
              "type": "object",
              "properties": {
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            },
            "duration_minutes": {
              "type": "number"
            },
            "expires_on_event": {
              "type": "string"
            },
            "combat_duration": {
              "type": "object",
              "properties": {
                "unit": {
                  "type": "string",
                  "enum": [
                    "turn",
                    "round"
                  ]
                },
                "count": {
                  "type": "number"
                }
              },
              "required": [
                "unit",
                "count"
              ],
              "additionalProperties": false
            },
            "activate_on": {
              "anyOf": [
                {
                  "type": "string",
                  "enum": [
                    "level_up"
                  ]
                },
                {
                  "type": "string",
                  "enum": [
                    "rest"
                  ]
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "resource_threshold"
                      ]
                    },
                    "resource_key": {
                      "type": "string"
                    },
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "event",
                    "resource_key",
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "attribute_threshold"
                      ]
                    },
                    "attribute_key": {
                      "type": "string"
                    },
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "event",
                    "attribute_key",
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "action_used"
                      ]
                    },
                    "action_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "action_key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "custom_event"
                      ]
                    },
                    "event_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "event_key"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "event": {
                      "type": "string",
                      "enum": [
                        "equipment_changed"
                      ]
                    },
                    "operation": {
                      "type": "string",
                      "enum": [
                        "equip",
                        "unequip"
                      ]
                    },
                    "slot_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "event",
                    "operation"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "actions": {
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
            "description": {
              "type": "string"
            },
            "resource_key": {
              "type": "string"
            },
            "uses_per_rest": {
              "type": "number"
            },
            "recharge_minutes": {
              "type": "number"
            },
            "requires_target": {
              "type": "boolean"
            },
            "roll": {
              "type": "object",
              "properties": {
                "faces": {
                  "type": "number"
                },
                "quantity": {
                  "type": "number"
                },
                "modifier": {
                  "type": "number"
                },
                "attribute_key": {
                  "type": "string"
                },
                "keep": {
                  "type": "object",
                  "properties": {
                    "mode": {
                      "type": "string",
                      "enum": [
                        "highest",
                        "lowest"
                      ]
                    },
                    "count": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "mode",
                    "count"
                  ],
                  "additionalProperties": false
                },
                "reroll": {
                  "type": "object",
                  "properties": {
                    "direction": {
                      "type": "string",
                      "enum": [
                        "at_or_below",
                        "at_or_above"
                      ]
                    },
                    "threshold": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "direction",
                    "threshold"
                  ],
                  "additionalProperties": false
                },
                "critical": {
                  "type": "object",
                  "properties": {
                    "success_at_or_above": {
                      "type": "number"
                    },
                    "failure_at_or_below": {
                      "type": "number"
                    }
                  },
                  "additionalProperties": false
                },
                "difficulty": {
                  "type": "number"
                },
                "outcome_effects": {
                  "type": "object",
                  "properties": {
                    "success": {
                      "type": "string"
                    },
                    "failure": {
                      "type": "string"
                    }
                  },
                  "additionalProperties": false
                }
              },
              "required": [
                "faces",
                "quantity",
                "modifier"
              ],
              "additionalProperties": false
            },
            "field_change": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "delta": {
                  "type": "number"
                }
              },
              "required": [
                "key",
                "delta"
              ],
              "additionalProperties": false
            },
            "prerequisites": {
              "type": "array",
              "items": {
                "anyOf": [
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "level"
                        ]
                      },
                      "minimum": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "kind",
                      "minimum"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "attribute"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "minimum": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "minimum"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "choice"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "value": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "value"
                    ],
                    "additionalProperties": false
                  }
                ]
              }
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "abilities": {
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
            "description": {
              "type": "string"
            },
            "action_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "grant_on_creation": {
              "type": "boolean"
            },
            "prerequisites": {
              "type": "array",
              "items": {
                "anyOf": [
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "level"
                        ]
                      },
                      "minimum": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "kind",
                      "minimum"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "attribute"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "minimum": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "minimum"
                    ],
                    "additionalProperties": false
                  },
                  {
                    "type": "object",
                    "properties": {
                      "kind": {
                        "type": "string",
                        "enum": [
                          "choice"
                        ]
                      },
                      "field_key": {
                        "type": "string"
                      },
                      "value": {
                        "type": "string"
                      }
                    },
                    "required": [
                      "kind",
                      "field_key",
                      "value"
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
            "action_keys"
          ],
          "additionalProperties": false
        }
      },
      "equipment_slots": {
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
            "category_ids": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "equipment_sets": {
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
            "pieces": {
              "type": "number"
            },
            "modifiers": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "target_key": {
                    "type": "string"
                  },
                  "amount": {
                    "type": "number"
                  }
                },
                "required": [
                  "target_key",
                  "amount"
                ],
                "additionalProperties": false
              }
            },
            "ability_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            },
            "effect_keys": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "required": [
            "key",
            "label",
            "pieces"
          ],
          "additionalProperties": false
        }
      },
      "rule_events": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "key": {
              "type": "string"
            },
            "label": {
              "type": "string"
            }
          },
          "required": [
            "key",
            "label"
          ],
          "additionalProperties": false
        }
      },
      "creation": {
        "type": "object",
        "properties": {
          "budgets": {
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
                "points": {
                  "type": "number"
                },
                "fields": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "field_key": {
                        "type": "string"
                      },
                      "minimum": {
                        "type": "number"
                      },
                      "maximum": {
                        "type": "number"
                      },
                      "costs": {
                        "type": "array",
                        "items": {
                          "type": "number"
                        }
                      }
                    },
                    "required": [
                      "field_key",
                      "minimum",
                      "maximum"
                    ],
                    "additionalProperties": false
                  }
                }
              },
              "required": [
                "key",
                "label",
                "points",
                "fields"
              ],
              "additionalProperties": false
            }
          },
          "groups": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "field_key": {
                  "type": "string"
                },
                "minimum": {
                  "type": "number"
                },
                "maximum": {
                  "type": "number"
                },
                "options": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "value": {
                        "type": "string"
                      },
                      "prerequisites": {
                        "type": "array",
                        "items": {
                          "anyOf": [
                            {
                              "type": "object",
                              "properties": {
                                "kind": {
                                  "type": "string",
                                  "enum": [
                                    "attribute"
                                  ]
                                },
                                "field_key": {
                                  "type": "string"
                                },
                                "minimum": {
                                  "type": "number"
                                }
                              },
                              "required": [
                                "kind",
                                "field_key",
                                "minimum"
                              ],
                              "additionalProperties": false
                            },
                            {
                              "type": "object",
                              "properties": {
                                "kind": {
                                  "type": "string",
                                  "enum": [
                                    "choice"
                                  ]
                                },
                                "field_key": {
                                  "type": "string"
                                },
                                "value": {
                                  "type": "string"
                                }
                              },
                              "required": [
                                "kind",
                                "field_key",
                                "value"
                              ],
                              "additionalProperties": false
                            }
                          ]
                        }
                      },
                      "grants": {
                        "type": "object",
                        "properties": {
                          "items": {
                            "type": "array",
                            "items": {
                              "type": "object",
                              "properties": {
                                "item_id": {
                                  "type": "string"
                                },
                                "quantity": {
                                  "type": "number"
                                }
                              },
                              "required": [
                                "item_id",
                                "quantity"
                              ],
                              "additionalProperties": false
                            }
                          },
                          "ability_keys": {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          },
                          "effect_keys": {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        },
                        "additionalProperties": false
                      }
                    },
                    "required": [
                      "value"
                    ],
                    "additionalProperties": false
                  }
                }
              },
              "required": [
                "field_key",
                "minimum",
                "maximum"
              ],
              "additionalProperties": false
            }
          },
          "templates": {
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
                "values": {
                  "type": "object",
                  "properties": {},
                  "additionalProperties": {
                    "anyOf": [
                      {
                        "type": "string"
                      },
                      {
                        "type": "number"
                      },
                      {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      }
                    ]
                  }
                },
                "grants": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "item_id": {
                            "type": "string"
                          },
                          "quantity": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "item_id",
                          "quantity"
                        ],
                        "additionalProperties": false
                      }
                    },
                    "ability_keys": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "effect_keys": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    }
                  },
                  "additionalProperties": false
                }
              },
              "required": [
                "key",
                "label",
                "values"
              ],
              "additionalProperties": false
            }
          },
          "requires_approval": {
            "type": "boolean"
          }
        },
        "additionalProperties": false
      },
      "milestones": {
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
            "level": {
              "type": "number"
            },
            "requires_approval": {
              "type": "boolean"
            },
            "after": {
              "type": "object",
              "properties": {
                "milestone_key": {
                  "type": "string"
                },
                "choice_key": {
                  "type": "string"
                }
              },
              "required": [
                "milestone_key",
                "choice_key"
              ],
              "additionalProperties": false
            },
            "choices": {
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
                  "attributes": {
                    "type": "object",
                    "properties": {},
                    "additionalProperties": {
                      "type": "number"
                    }
                  },
                  "resources": {
                    "type": "object",
                    "properties": {},
                    "additionalProperties": {
                      "type": "number"
                    }
                  },
                  "ability_keys": {
                    "type": "array",
                    "items": {
                      "type": "string"
                    }
                  }
                },
                "required": [
                  "key",
                  "label"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "key",
            "label",
            "choices"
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
  "StoreTaxonomy": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string",
        "enum": [
          "category",
          "rarity"
        ]
      },
      "name": {
        "type": "string"
      },
      "is_active": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "kind",
      "name",
      "is_active"
    ],
    "additionalProperties": false
  },
  "StoreCatalogItem": {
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
      "item_type": {
        "type": "string"
      },
      "image_url": {
        "type": "string",
        "nullable": true
      },
      "image_path": {
        "type": "string",
        "nullable": true
      },
      "category_id": {
        "type": "string",
        "nullable": true
      },
      "rarity_id": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "enum": [
          "archived",
          "active"
        ]
      },
      "revision": {
        "type": "number"
      },
      "equipment": {
        "type": "object",
        "properties": {
          "slot_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "prerequisites": {
            "type": "array",
            "items": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "level"
                      ]
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "attribute"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "choice"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "value": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "value"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "set_key": {
            "type": "string"
          },
          "bound": {
            "type": "boolean"
          },
          "modifiers": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            }
          },
          "ability_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effect_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "slot_keys"
        ],
        "additionalProperties": false
      },
      "item_rules": {
        "type": "object",
        "properties": {
          "properties": {
            "type": "object",
            "properties": {
              "weight": {
                "type": "number"
              },
              "capacity": {
                "type": "number"
              },
              "durability": {
                "type": "number"
              },
              "uses": {
                "type": "number"
              },
              "custom": {
                "type": "object",
                "properties": {},
                "additionalProperties": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "boolean"
                    },
                    {
                      "type": "boolean"
                    }
                  ]
                }
              }
            },
            "additionalProperties": false
          },
          "consumable": {
            "type": "object",
            "properties": {
              "prerequisites": {
                "type": "array",
                "items": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "level"
                          ]
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "attribute"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "choice"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "value": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "value"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "recover": {
                "type": "object",
                "properties": {
                  "resource_key": {
                    "type": "string"
                  },
                  "amount": {
                    "type": "number"
                  }
                },
                "required": [
                  "resource_key",
                  "amount"
                ],
                "additionalProperties": false
              },
              "apply_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "remove_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "action_key": {
                "type": "string"
              },
              "grant_ability": {
                "type": "object",
                "properties": {
                  "key": {
                    "type": "string"
                  },
                  "duration_minutes": {
                    "type": "number"
                  }
                },
                "required": [
                  "key",
                  "duration_minutes"
                ],
                "additionalProperties": false
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "item_type",
      "image_url",
      "image_path",
      "category_id",
      "rarity_id",
      "status",
      "revision"
    ],
    "additionalProperties": false
  },
  "StoreCatalogInput": {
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
      },
      "image_path": {
        "type": "string",
        "nullable": true
      },
      "category_id": {
        "type": "string",
        "nullable": true
      },
      "rarity_id": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      },
      "equipment": {
        "type": "object",
        "properties": {
          "slot_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "prerequisites": {
            "type": "array",
            "items": {
              "anyOf": [
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "level"
                      ]
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "attribute"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "minimum": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "minimum"
                  ],
                  "additionalProperties": false
                },
                {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "choice"
                      ]
                    },
                    "field_key": {
                      "type": "string"
                    },
                    "value": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "kind",
                    "field_key",
                    "value"
                  ],
                  "additionalProperties": false
                }
              ]
            }
          },
          "set_key": {
            "type": "string"
          },
          "bound": {
            "type": "boolean"
          },
          "modifiers": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            }
          },
          "ability_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "effect_keys": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "required": [
          "slot_keys"
        ],
        "additionalProperties": false,
        "nullable": true
      },
      "item_rules": {
        "type": "object",
        "properties": {
          "properties": {
            "type": "object",
            "properties": {
              "weight": {
                "type": "number"
              },
              "capacity": {
                "type": "number"
              },
              "durability": {
                "type": "number"
              },
              "uses": {
                "type": "number"
              },
              "custom": {
                "type": "object",
                "properties": {},
                "additionalProperties": {
                  "anyOf": [
                    {
                      "type": "string"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "boolean"
                    },
                    {
                      "type": "boolean"
                    }
                  ]
                }
              }
            },
            "additionalProperties": false
          },
          "consumable": {
            "type": "object",
            "properties": {
              "prerequisites": {
                "type": "array",
                "items": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "level"
                          ]
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "attribute"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "minimum": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "minimum"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "choice"
                          ]
                        },
                        "field_key": {
                          "type": "string"
                        },
                        "value": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "field_key",
                        "value"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "recover": {
                "type": "object",
                "properties": {
                  "resource_key": {
                    "type": "string"
                  },
                  "amount": {
                    "type": "number"
                  }
                },
                "required": [
                  "resource_key",
                  "amount"
                ],
                "additionalProperties": false
              },
              "apply_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "remove_conditions": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "action_key": {
                "type": "string"
              },
              "grant_ability": {
                "type": "object",
                "properties": {
                  "key": {
                    "type": "string"
                  },
                  "duration_minutes": {
                    "type": "number"
                  }
                },
                "required": [
                  "key",
                  "duration_minutes"
                ],
                "additionalProperties": false
              }
            },
            "additionalProperties": false
          }
        },
        "additionalProperties": false,
        "nullable": true
      }
    },
    "required": [
      "name",
      "description",
      "item_type",
      "image_url",
      "image_path",
      "category_id",
      "rarity_id",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "StoreCatalogPage": {
    "type": "object",
    "properties": {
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
            "item_type": {
              "type": "string"
            },
            "image_url": {
              "type": "string",
              "nullable": true
            },
            "image_path": {
              "type": "string",
              "nullable": true
            },
            "category_id": {
              "type": "string",
              "nullable": true
            },
            "rarity_id": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "enum": [
                "archived",
                "active"
              ]
            },
            "revision": {
              "type": "number"
            },
            "equipment": {
              "type": "object",
              "properties": {
                "slot_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "prerequisites": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "level"
                            ]
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "attribute"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "choice"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "value"
                        ],
                        "additionalProperties": false
                      }
                    ]
                  }
                },
                "set_key": {
                  "type": "string"
                },
                "bound": {
                  "type": "boolean"
                },
                "modifiers": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "target_key": {
                        "type": "string"
                      },
                      "amount": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "target_key",
                      "amount"
                    ],
                    "additionalProperties": false
                  }
                },
                "ability_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "effect_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "slot_keys"
              ],
              "additionalProperties": false
            },
            "item_rules": {
              "type": "object",
              "properties": {
                "properties": {
                  "type": "object",
                  "properties": {
                    "weight": {
                      "type": "number"
                    },
                    "capacity": {
                      "type": "number"
                    },
                    "durability": {
                      "type": "number"
                    },
                    "uses": {
                      "type": "number"
                    },
                    "custom": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "boolean"
                          },
                          {
                            "type": "boolean"
                          }
                        ]
                      }
                    }
                  },
                  "additionalProperties": false
                },
                "consumable": {
                  "type": "object",
                  "properties": {
                    "prerequisites": {
                      "type": "array",
                      "items": {
                        "anyOf": [
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "level"
                                ]
                              },
                              "minimum": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "kind",
                              "minimum"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "attribute"
                                ]
                              },
                              "field_key": {
                                "type": "string"
                              },
                              "minimum": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "kind",
                              "field_key",
                              "minimum"
                            ],
                            "additionalProperties": false
                          },
                          {
                            "type": "object",
                            "properties": {
                              "kind": {
                                "type": "string",
                                "enum": [
                                  "choice"
                                ]
                              },
                              "field_key": {
                                "type": "string"
                              },
                              "value": {
                                "type": "string"
                              }
                            },
                            "required": [
                              "kind",
                              "field_key",
                              "value"
                            ],
                            "additionalProperties": false
                          }
                        ]
                      }
                    },
                    "recover": {
                      "type": "object",
                      "properties": {
                        "resource_key": {
                          "type": "string"
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "resource_key",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    "apply_conditions": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "remove_conditions": {
                      "type": "array",
                      "items": {
                        "type": "string"
                      }
                    },
                    "action_key": {
                      "type": "string"
                    },
                    "grant_ability": {
                      "type": "object",
                      "properties": {
                        "key": {
                          "type": "string"
                        },
                        "duration_minutes": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "key",
                        "duration_minutes"
                      ],
                      "additionalProperties": false
                    }
                  },
                  "additionalProperties": false
                }
              },
              "additionalProperties": false
            }
          },
          "required": [
            "id",
            "name",
            "description",
            "item_type",
            "image_url",
            "image_path",
            "category_id",
            "rarity_id",
            "status",
            "revision"
          ],
          "additionalProperties": false
        }
      },
      "taxonomy": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "kind": {
              "type": "string",
              "enum": [
                "category",
                "rarity"
              ]
            },
            "name": {
              "type": "string"
            },
            "is_active": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "kind",
            "name",
            "is_active"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "items",
      "taxonomy",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "StoreCatalogQuery": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string"
      },
      "category_id": {
        "type": "string"
      },
      "rarity_id": {
        "type": "string"
      },
      "status": {
        "type": "string",
        "enum": [
          "archived",
          "active"
        ]
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      },
      "sort": {
        "type": "string",
        "enum": [
          "name",
          "newest"
        ]
      }
    },
    "additionalProperties": false
  },
  "StoreAdministrativeOffer": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "item_id": {
        "type": "string"
      },
      "item_name": {
        "type": "string"
      },
      "price": {
        "type": "number"
      },
      "is_available": {
        "type": "boolean"
      },
      "stock_remaining": {
        "type": "number",
        "nullable": true
      },
      "promotional_price": {
        "type": "number",
        "nullable": true
      },
      "promotion_starts_at": {
        "type": "string",
        "nullable": true
      },
      "promotion_ends_at": {
        "type": "string",
        "nullable": true
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "item_id",
      "item_name",
      "price",
      "is_available",
      "stock_remaining",
      "promotional_price",
      "promotion_starts_at",
      "promotion_ends_at",
      "revision"
    ],
    "additionalProperties": false
  },
  "StoreOfferAdministrationInput": {
    "type": "object",
    "properties": {
      "price": {
        "type": "number"
      },
      "is_available": {
        "type": "boolean"
      },
      "stock_remaining": {
        "type": "number",
        "nullable": true
      },
      "promotional_price": {
        "type": "number",
        "nullable": true
      },
      "promotion_starts_at": {
        "type": "string",
        "nullable": true
      },
      "promotion_ends_at": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "price",
      "is_available",
      "stock_remaining",
      "promotional_price",
      "promotion_starts_at",
      "promotion_ends_at",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "StoreTransactions": {
    "type": "object",
    "properties": {
      "transactions": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "occurred_at": {
              "type": "string"
            },
            "type": {
              "type": "string"
            },
            "character_id": {
              "type": "string",
              "nullable": true
            },
            "character_name": {
              "type": "string",
              "nullable": true
            },
            "currency_name_snapshot": {
              "type": "string",
              "nullable": true
            },
            "amount": {
              "type": "number",
              "nullable": true
            },
            "item_name": {
              "type": "string",
              "nullable": true
            },
            "quantity": {
              "type": "number",
              "nullable": true
            },
            "previous_stock": {
              "type": "number",
              "nullable": true
            },
            "next_stock": {
              "type": "number",
              "nullable": true
            }
          },
          "required": [
            "id",
            "occurred_at",
            "type",
            "character_id",
            "character_name",
            "currency_name_snapshot",
            "amount",
            "item_name",
            "quantity"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "transactions",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "StoreAdministrationMutation": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "item_id": {
        "type": "string"
      }
    },
    "required": [
      "status"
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
      "item_image_path": {
        "type": "string",
        "nullable": true
      },
      "item_archived": {
        "type": "boolean"
      },
      "stock_remaining": {
        "type": "number",
        "nullable": true
      },
      "promotional_price": {
        "type": "number",
        "nullable": true
      },
      "promotion_starts_at": {
        "type": "string",
        "nullable": true
      },
      "promotion_ends_at": {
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
            "image_path": {
              "type": "string",
              "nullable": true
            },
            "is_archived": {
              "type": "boolean"
            },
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
            "item_image_path": {
              "type": "string",
              "nullable": true
            },
            "item_archived": {
              "type": "boolean"
            },
            "stock_remaining": {
              "type": "number",
              "nullable": true
            },
            "promotional_price": {
              "type": "number",
              "nullable": true
            },
            "promotion_starts_at": {
              "type": "string",
              "nullable": true
            },
            "promotion_ends_at": {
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
      "image_path": {
        "type": "string",
        "nullable": true
      },
      "is_archived": {
        "type": "boolean"
      },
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
            "item_image_path": {
              "type": "string",
              "nullable": true
            },
            "item_archived": {
              "type": "boolean"
            },
            "stock_remaining": {
              "type": "number",
              "nullable": true
            },
            "promotional_price": {
              "type": "number",
              "nullable": true
            },
            "promotion_starts_at": {
              "type": "string",
              "nullable": true
            },
            "promotion_ends_at": {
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
  "StorefrontInput": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string",
        "nullable": true
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "access": {
        "type": "string",
        "enum": [
          "members",
          "staff"
        ]
      },
      "active": {
        "type": "boolean"
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "location_id",
      "access",
      "active",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "StorefrontOfferInput": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string",
        "nullable": true
      },
      "store_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "service_name": {
        "type": "string",
        "nullable": true
      },
      "service_description": {
        "type": "string",
        "nullable": true
      },
      "currency_id": {
        "type": "string"
      },
      "price": {
        "type": "string"
      },
      "stock": {
        "type": "number",
        "nullable": true
      },
      "active": {
        "type": "boolean"
      },
      "promotion_price": {
        "type": "string",
        "nullable": true
      },
      "promotion_start": {
        "type": "string",
        "nullable": true
      },
      "promotion_end": {
        "type": "string",
        "nullable": true
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "store_id",
      "item_id",
      "service_name",
      "service_description",
      "currency_id",
      "price",
      "stock",
      "active",
      "promotion_price",
      "promotion_start",
      "promotion_end",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "StorefrontPurchaseInput": {
    "type": "object",
    "properties": {
      "offer_id": {
        "type": "string"
      },
      "request_id": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "expected_revision": {
        "type": "number"
      },
      "expected_unit_price": {
        "type": "string"
      },
      "currency_id": {
        "type": "string"
      }
    },
    "required": [
      "offer_id",
      "request_id",
      "quantity",
      "expected_revision",
      "expected_unit_price",
      "currency_id"
    ],
    "additionalProperties": false
  },
  "Storefront": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "location_id": {
        "type": "string",
        "nullable": true
      },
      "location_name": {
        "type": "string",
        "nullable": true
      },
      "access": {
        "type": "string",
        "enum": [
          "members",
          "staff"
        ]
      },
      "active": {
        "type": "boolean"
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "location_id",
      "location_name",
      "access",
      "active",
      "revision"
    ],
    "additionalProperties": false
  },
  "StorefrontOffer": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "store_id": {
        "type": "string"
      },
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "currency_id": {
        "type": "string"
      },
      "currency_name": {
        "type": "string"
      },
      "price": {
        "type": "string"
      },
      "unit_price": {
        "type": "string"
      },
      "stock": {
        "type": "number",
        "nullable": true
      },
      "active": {
        "type": "boolean"
      },
      "promotion_price": {
        "type": "string",
        "nullable": true
      },
      "promotion_start": {
        "type": "string",
        "nullable": true
      },
      "promotion_end": {
        "type": "string",
        "nullable": true
      },
      "revision": {
        "type": "number"
      },
      "balance": {
        "type": "string",
        "nullable": true
      }
    },
    "required": [
      "id",
      "store_id",
      "item_id",
      "name",
      "description",
      "currency_id",
      "currency_name",
      "price",
      "unit_price",
      "stock",
      "active",
      "promotion_price",
      "promotion_start",
      "promotion_end",
      "revision",
      "balance"
    ],
    "additionalProperties": false
  },
  "StorefrontOrder": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "purchased_at": {
        "type": "string"
      },
      "store_name": {
        "type": "string"
      },
      "offer_name": {
        "type": "string"
      },
      "service_description": {
        "type": "string",
        "nullable": true
      },
      "currency_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "amount": {
        "type": "string"
      },
      "character_name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "purchased_at",
      "store_name",
      "offer_name",
      "service_description",
      "currency_name",
      "quantity",
      "amount",
      "character_name"
    ],
    "additionalProperties": false
  },
  "StorefrontPage": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "stores": {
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
              "type": "string"
            },
            "location_id": {
              "type": "string",
              "nullable": true
            },
            "location_name": {
              "type": "string",
              "nullable": true
            },
            "access": {
              "type": "string",
              "enum": [
                "members",
                "staff"
              ]
            },
            "active": {
              "type": "boolean"
            },
            "revision": {
              "type": "number"
            }
          },
          "required": [
            "id",
            "name",
            "description",
            "location_id",
            "location_name",
            "access",
            "active",
            "revision"
          ],
          "additionalProperties": false
        }
      },
      "offers": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "store_id": {
              "type": "string"
            },
            "item_id": {
              "type": "string",
              "nullable": true
            },
            "name": {
              "type": "string"
            },
            "description": {
              "type": "string"
            },
            "currency_id": {
              "type": "string"
            },
            "currency_name": {
              "type": "string"
            },
            "price": {
              "type": "string"
            },
            "unit_price": {
              "type": "string"
            },
            "stock": {
              "type": "number",
              "nullable": true
            },
            "active": {
              "type": "boolean"
            },
            "promotion_price": {
              "type": "string",
              "nullable": true
            },
            "promotion_start": {
              "type": "string",
              "nullable": true
            },
            "promotion_end": {
              "type": "string",
              "nullable": true
            },
            "revision": {
              "type": "number"
            },
            "balance": {
              "type": "string",
              "nullable": true
            }
          },
          "required": [
            "id",
            "store_id",
            "item_id",
            "name",
            "description",
            "currency_id",
            "currency_name",
            "price",
            "unit_price",
            "stock",
            "active",
            "promotion_price",
            "promotion_start",
            "promotion_end",
            "revision",
            "balance"
          ],
          "additionalProperties": false
        }
      },
      "orders": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "purchased_at": {
              "type": "string"
            },
            "store_name": {
              "type": "string"
            },
            "offer_name": {
              "type": "string"
            },
            "service_description": {
              "type": "string",
              "nullable": true
            },
            "currency_name": {
              "type": "string"
            },
            "quantity": {
              "type": "number"
            },
            "amount": {
              "type": "string"
            },
            "character_name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "purchased_at",
            "store_name",
            "offer_name",
            "service_description",
            "currency_name",
            "quantity",
            "amount",
            "character_name"
          ],
          "additionalProperties": false
        }
      },
      "has_more": {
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
      "locations": {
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
      "currencies": {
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
            "active": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "name",
            "active"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "status",
      "stores",
      "offers",
      "orders",
      "has_more",
      "items",
      "locations",
      "currencies"
    ],
    "additionalProperties": false
  },
  "StorefrontMutation": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "id": {
        "type": "string"
      },
      "revision": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "id",
      "revision"
    ],
    "additionalProperties": false
  },
  "StorefrontReceipt": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "purchased"
        ]
      },
      "purchase_id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "item_id": {
        "type": "string",
        "nullable": true
      },
      "currency_name": {
        "type": "string"
      },
      "quantity": {
        "type": "number"
      },
      "amount": {
        "type": "string"
      },
      "balance": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "purchase_id",
      "name",
      "item_id",
      "currency_name",
      "quantity",
      "amount",
      "balance"
    ],
    "additionalProperties": false
  },
  "MemberStatus": {
    "type": "string",
    "enum": [
      "active",
      "suspended",
      "removed"
    ]
  },
  "AdministrativeLocationKind": {
    "type": "string",
    "enum": [
      "voice",
      "locality",
      "arena",
      "table"
    ]
  },
  "AdministrativeCharacter": {
    "type": "object",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "status": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "status"
    ],
    "additionalProperties": false
  },
  "AdministrativeMember": {
    "type": "object",
    "properties": {
      "user_id": {
        "type": "string"
      },
      "username": {
        "type": "string",
        "nullable": true
      },
      "display_name": {
        "type": "string"
      },
      "role": {
        "type": "string",
        "enum": [
          "owner",
          "mod",
          "user"
        ]
      },
      "status": {
        "type": "string",
        "enum": [
          "active",
          "suspended",
          "removed"
        ]
      },
      "joined_at": {
        "type": "string"
      },
      "characters": {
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
            "status": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name",
            "status"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "user_id",
      "username",
      "display_name",
      "role",
      "status",
      "joined_at",
      "characters"
    ],
    "additionalProperties": false
  },
  "AdministrativeActivity": {
    "type": "object",
    "properties": {
      "id": {
        "type": "number"
      },
      "actor_name": {
        "type": "string"
      },
      "action": {
        "type": "string"
      },
      "resource_id": {
        "type": "string",
        "nullable": true
      },
      "occurred_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "actor_name",
      "action",
      "resource_id",
      "occurred_at"
    ],
    "additionalProperties": false
  },
  "AdministrativeLocation": {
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
      "kind": {
        "type": "string",
        "enum": [
          "voice",
          "locality",
          "arena",
          "table"
        ]
      },
      "status": {
        "type": "string",
        "enum": [
          "archived",
          "active"
        ]
      },
      "featured": {
        "type": "boolean"
      },
      "sort_order": {
        "type": "number"
      },
      "is_visible": {
        "type": "boolean"
      },
      "image_path": {
        "type": "string",
        "nullable": true
      },
      "max_players": {
        "type": "number",
        "nullable": true
      },
      "player_count": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "kind",
      "status",
      "featured",
      "sort_order",
      "is_visible",
      "image_path",
      "max_players",
      "player_count"
    ],
    "additionalProperties": false
  },
  "AdministrativeLocationDetail": {
    "type": "object",
    "properties": {
      "location": {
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
          "kind": {
            "type": "string",
            "enum": [
              "voice",
              "locality",
              "arena",
              "table"
            ]
          },
          "status": {
            "type": "string",
            "enum": [
              "archived",
              "active"
            ]
          },
          "featured": {
            "type": "boolean"
          },
          "sort_order": {
            "type": "number"
          },
          "is_visible": {
            "type": "boolean"
          },
          "image_path": {
            "type": "string",
            "nullable": true
          },
          "max_players": {
            "type": "number",
            "nullable": true
          },
          "player_count": {
            "type": "number"
          }
        },
        "required": [
          "id",
          "name",
          "description",
          "kind",
          "status",
          "featured",
          "sort_order",
          "is_visible",
          "image_path",
          "max_players",
          "player_count"
        ],
        "additionalProperties": false
      },
      "settings": {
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
              "type": "string",
              "enum": [
                "owner",
                "mod",
                "user"
              ]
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
      "participants": {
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
            "characters": {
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
                  "status": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "name",
                  "status"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "user_id",
            "display_name",
            "characters"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "location",
      "settings",
      "members",
      "participants"
    ],
    "additionalProperties": false
  },
  "AdministrativeLocationInput": {
    "type": "object",
    "properties": {
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string",
        "nullable": true
      },
      "kind": {
        "type": "string",
        "enum": [
          "voice",
          "locality",
          "arena",
          "table"
        ]
      },
      "featured": {
        "type": "boolean"
      },
      "sort_order": {
        "type": "number"
      },
      "is_visible": {
        "type": "boolean"
      },
      "image_path": {
        "type": "string",
        "nullable": true
      },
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
      "name",
      "description",
      "kind",
      "featured",
      "sort_order",
      "is_visible",
      "image_path",
      "max_players",
      "roles",
      "users"
    ],
    "additionalProperties": false
  },
  "AdministrativeOverview": {
    "type": "object",
    "properties": {
      "counts": {
        "type": "object",
        "properties": {
          "members": {
            "type": "number"
          },
          "characters": {
            "type": "number"
          },
          "localities": {
            "type": "number"
          }
        },
        "required": [
          "members",
          "characters",
          "localities"
        ],
        "additionalProperties": false
      },
      "upcoming_events": {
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
            },
            "series_id": {
              "type": "string",
              "nullable": true
            },
            "series_ordinal": {
              "type": "number",
              "nullable": true
            },
            "series_revision": {
              "type": "number",
              "nullable": true
            },
            "location_name": {
              "type": "string",
              "nullable": true
            },
            "timezone": {
              "type": "string"
            },
            "status": {
              "type": "string",
              "enum": [
                "cancelled",
                "scheduled",
                "in_progress",
                "finished"
              ]
            },
            "revision": {
              "type": "number"
            },
            "location_id": {
              "type": "string",
              "nullable": true
            },
            "registration_enabled": {
              "type": "boolean"
            },
            "capacity": {
              "type": "number",
              "nullable": true
            },
            "finished_at": {
              "type": "string",
              "nullable": true
            },
            "cancelled_at": {
              "type": "string",
              "nullable": true
            },
            "registered_count": {
              "type": "number"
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
        }
      },
      "activities": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "number"
            },
            "actor_name": {
              "type": "string"
            },
            "action": {
              "type": "string"
            },
            "resource_id": {
              "type": "string",
              "nullable": true
            },
            "occurred_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "actor_name",
            "action",
            "resource_id",
            "occurred_at"
          ],
          "additionalProperties": false
        }
      },
      "pending_configuration": {
        "type": "array",
        "items": {
          "type": "string"
        }
      }
    },
    "required": [
      "counts",
      "upcoming_events",
      "activities",
      "pending_configuration"
    ],
    "additionalProperties": false
  },
  "AdministrativeMemberPage": {
    "type": "object",
    "properties": {
      "members": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "user_id": {
              "type": "string"
            },
            "username": {
              "type": "string",
              "nullable": true
            },
            "display_name": {
              "type": "string"
            },
            "role": {
              "type": "string",
              "enum": [
                "owner",
                "mod",
                "user"
              ]
            },
            "status": {
              "type": "string",
              "enum": [
                "active",
                "suspended",
                "removed"
              ]
            },
            "joined_at": {
              "type": "string"
            },
            "characters": {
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
                  "status": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "name",
                  "status"
                ],
                "additionalProperties": false
              }
            }
          },
          "required": [
            "user_id",
            "username",
            "display_name",
            "role",
            "status",
            "joined_at",
            "characters"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "members",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "AdministrativeLocationPage": {
    "type": "object",
    "properties": {
      "locations": {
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
            "kind": {
              "type": "string",
              "enum": [
                "voice",
                "locality",
                "arena",
                "table"
              ]
            },
            "status": {
              "type": "string",
              "enum": [
                "archived",
                "active"
              ]
            },
            "featured": {
              "type": "boolean"
            },
            "sort_order": {
              "type": "number"
            },
            "is_visible": {
              "type": "boolean"
            },
            "image_path": {
              "type": "string",
              "nullable": true
            },
            "max_players": {
              "type": "number",
              "nullable": true
            },
            "player_count": {
              "type": "number"
            }
          },
          "required": [
            "id",
            "name",
            "description",
            "kind",
            "status",
            "featured",
            "sort_order",
            "is_visible",
            "image_path",
            "max_players",
            "player_count"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "locations",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "AdministrativeActivityPage": {
    "type": "object",
    "properties": {
      "activities": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "number"
            },
            "actor_name": {
              "type": "string"
            },
            "action": {
              "type": "string"
            },
            "resource_id": {
              "type": "string",
              "nullable": true
            },
            "occurred_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "actor_name",
            "action",
            "resource_id",
            "occurred_at"
          ],
          "additionalProperties": false
        }
      }
    },
    "required": [
      "activities"
    ],
    "additionalProperties": false
  },
  "AdministrativeListQuery": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      },
      "role": {
        "type": "string",
        "enum": [
          "owner",
          "mod",
          "user"
        ]
      },
      "member_status": {
        "type": "string",
        "enum": [
          "active",
          "suspended",
          "removed"
        ]
      },
      "kind": {
        "type": "string",
        "enum": [
          "voice",
          "locality",
          "arena",
          "table"
        ]
      },
      "location_status": {
        "type": "string",
        "enum": [
          "archived",
          "active"
        ]
      },
      "availability": {
        "type": "string",
        "enum": [
          "available",
          "full"
        ]
      }
    },
    "additionalProperties": false
  },
  "AdministrativeMutation": {
    "type": "object",
    "properties": {
      "status": {
        "type": "string",
        "enum": [
          "ok"
        ]
      },
      "location_id": {
        "type": "string"
      }
    },
    "required": [
      "status"
    ],
    "additionalProperties": false
  },
  "AdministrativePreview": {
    "type": "object",
    "properties": {
      "system": {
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
          "access_mode": {
            "type": "string",
            "enum": [
              "approval",
              "public",
              "password",
              "invite_only"
            ]
          },
          "access_revision": {
            "type": "number"
          },
          "modules": {
            "type": "object",
            "properties": {
              "inventory": {
                "type": "boolean"
              },
              "economy": {
                "type": "boolean"
              },
              "store": {
                "type": "boolean"
              },
              "trading": {
                "type": "boolean"
              },
              "experience": {
                "type": "boolean"
              },
              "daily_rewards": {
                "type": "boolean"
              },
              "events": {
                "type": "boolean"
              },
              "community": {
                "type": "boolean"
              }
            },
            "required": [
              "inventory",
              "economy",
              "store",
              "trading",
              "experience",
              "daily_rewards",
              "events",
              "community"
            ],
            "additionalProperties": false
          },
          "modules_revision": {
            "type": "number"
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
      }
    },
    "required": [
      "system"
    ],
    "additionalProperties": false
  },
  "SystemAudit": {
    "type": "object",
    "properties": {
      "entries": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "id": {
              "type": "string"
            },
            "actor_user_id": {
              "type": "string",
              "nullable": true
            },
            "actor_name": {
              "type": "string",
              "nullable": true
            },
            "occurred_at": {
              "type": "string"
            },
            "action": {
              "type": "string"
            },
            "resource_type": {
              "type": "string"
            },
            "resource_id": {
              "type": "string",
              "nullable": true
            },
            "format_version": {
              "type": "number"
            },
            "changes": {
              "type": "object",
              "properties": {
                "before": {
                  "type": "object",
                  "properties": {},
                  "additionalProperties": {},
                  "nullable": true
                },
                "after": {
                  "type": "object",
                  "properties": {},
                  "additionalProperties": {},
                  "nullable": true
                },
                "fields_changed": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "before",
                "after",
                "fields_changed"
              ],
              "additionalProperties": false,
              "nullable": true
            }
          },
          "required": [
            "id",
            "actor_user_id",
            "actor_name",
            "occurred_at",
            "action",
            "resource_type",
            "resource_id",
            "format_version",
            "changes"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "entries",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "SystemAuditQuery": {
    "type": "object",
    "properties": {
      "page": {},
      "page_size": {},
      "actor_user_id": {
        "type": "string"
      },
      "resource_id": {
        "type": "string"
      },
      "resource_type": {
        "type": "string",
        "enum": [
          "progression",
          "event",
          "poll",
          "suggestion",
          "experience",
          "daily_rewards",
          "locality",
          "system",
          "invitation",
          "member",
          "locality_permission",
          "store_item",
          "store_offer",
          "store_taxonomy",
          "stock",
          "sheet",
          "publication",
          "admission",
          "administration"
        ]
      },
      "action": {
        "type": "string"
      },
      "from": {
        "type": "string"
      },
      "to": {
        "type": "string"
      }
    },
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
      },
      "image_path": {
        "type": "string",
        "nullable": true
      },
      "sort_order": {
        "type": "number"
      },
      "is_visible": {
        "type": "boolean"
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
            },
            "image_path": {
              "type": "string",
              "nullable": true
            },
            "sort_order": {
              "type": "number"
            },
            "is_visible": {
              "type": "boolean"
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
  "SystemModuleFlags": {
    "type": "object",
    "properties": {
      "inventory": {
        "type": "boolean"
      },
      "economy": {
        "type": "boolean"
      },
      "store": {
        "type": "boolean"
      },
      "trading": {
        "type": "boolean"
      },
      "experience": {
        "type": "boolean"
      },
      "daily_rewards": {
        "type": "boolean"
      },
      "events": {
        "type": "boolean"
      },
      "community": {
        "type": "boolean"
      }
    },
    "required": [
      "inventory",
      "economy",
      "store",
      "trading",
      "experience",
      "daily_rewards",
      "events",
      "community"
    ],
    "additionalProperties": false
  },
  "SystemModuleKey": {
    "type": "string",
    "enum": [
      "events",
      "inventory",
      "economy",
      "store",
      "trading",
      "experience",
      "daily_rewards",
      "community"
    ]
  },
  "SystemModules": {
    "type": "object",
    "properties": {
      "modules": {
        "type": "object",
        "properties": {
          "inventory": {
            "type": "boolean"
          },
          "economy": {
            "type": "boolean"
          },
          "store": {
            "type": "boolean"
          },
          "trading": {
            "type": "boolean"
          },
          "experience": {
            "type": "boolean"
          },
          "daily_rewards": {
            "type": "boolean"
          },
          "events": {
            "type": "boolean"
          },
          "community": {
            "type": "boolean"
          }
        },
        "required": [
          "inventory",
          "economy",
          "store",
          "trading",
          "experience",
          "daily_rewards",
          "events",
          "community"
        ],
        "additionalProperties": false
      },
      "revision": {
        "type": "number"
      },
      "blocked": {
        "type": "boolean"
      },
      "reasons": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "counts": {
        "type": "object",
        "properties": {
          "pending_trades": {
            "type": "number"
          },
          "active_events": {
            "type": "number"
          }
        },
        "required": [
          "pending_trades",
          "active_events"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "modules",
      "revision",
      "blocked",
      "reasons",
      "counts"
    ],
    "additionalProperties": false
  },
  "SystemModulesInput": {
    "type": "object",
    "properties": {
      "modules": {
        "type": "object",
        "properties": {
          "inventory": {
            "type": "boolean"
          },
          "economy": {
            "type": "boolean"
          },
          "store": {
            "type": "boolean"
          },
          "trading": {
            "type": "boolean"
          },
          "experience": {
            "type": "boolean"
          },
          "daily_rewards": {
            "type": "boolean"
          },
          "events": {
            "type": "boolean"
          },
          "community": {
            "type": "boolean"
          }
        },
        "required": [
          "inventory",
          "economy",
          "store",
          "trading",
          "experience",
          "daily_rewards",
          "events",
          "community"
        ],
        "additionalProperties": false
      },
      "expected_revision": {
        "type": "number"
      }
    },
    "required": [
      "modules",
      "expected_revision"
    ],
    "additionalProperties": false
  },
  "SystemOwnerTransferSettings": {
    "type": "object",
    "properties": {
      "is_owner": {
        "type": "boolean"
      },
      "pending": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "target_user_id": {
            "type": "string"
          },
          "target_name": {
            "type": "string",
            "nullable": true
          },
          "created_at": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "target_user_id",
          "target_name",
          "created_at"
        ],
        "additionalProperties": false,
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
      "is_owner",
      "pending",
      "candidates"
    ],
    "additionalProperties": false
  },
  "SystemAccessMode": {
    "type": "string",
    "enum": [
      "approval",
      "public",
      "password",
      "invite_only"
    ]
  },
  "SystemAccessSettings": {
    "type": "object",
    "properties": {
      "access_mode": {
        "type": "string",
        "enum": [
          "approval",
          "public",
          "password",
          "invite_only"
        ]
      },
      "revision": {
        "type": "number"
      },
      "pending_requests": {
        "type": "number"
      },
      "password_configured": {
        "type": "boolean"
      }
    },
    "required": [
      "access_mode",
      "revision",
      "pending_requests",
      "password_configured"
    ],
    "additionalProperties": false
  },
  "SystemAccessSave": {
    "type": "object",
    "properties": {
      "access_mode": {
        "type": "string",
        "enum": [
          "approval",
          "public",
          "password",
          "invite_only"
        ]
      },
      "expected_revision": {
        "type": "number"
      },
      "confirm_cancel_pending": {
        "type": "boolean"
      },
      "password": {
        "type": "string"
      }
    },
    "required": [
      "access_mode",
      "expected_revision",
      "confirm_cancel_pending"
    ],
    "additionalProperties": false
  },
  "SystemInvitation": {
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
      "inviter_user_id": {
        "type": "string"
      },
      "invitee_user_id": {
        "type": "string"
      },
      "invitee_name": {
        "type": "string",
        "nullable": true
      },
      "status": {
        "type": "string",
        "enum": [
          "accepted",
          "cancelled",
          "expired",
          "pending_owner_approval",
          "pending_recipient",
          "declined",
          "revoked"
        ]
      },
      "expires_at": {
        "type": "string"
      },
      "revoked_at": {
        "type": "string",
        "nullable": true
      },
      "revision": {
        "type": "number"
      },
      "created_at": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "game_system_id",
      "chat_id",
      "inviter_user_id",
      "invitee_user_id",
      "invitee_name",
      "status",
      "expires_at",
      "revoked_at",
      "revision",
      "created_at"
    ],
    "additionalProperties": false
  },
  "SystemInvitations": {
    "type": "object",
    "properties": {
      "invitations": {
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
            "inviter_user_id": {
              "type": "string"
            },
            "invitee_user_id": {
              "type": "string"
            },
            "invitee_name": {
              "type": "string",
              "nullable": true
            },
            "status": {
              "type": "string",
              "enum": [
                "accepted",
                "cancelled",
                "expired",
                "pending_owner_approval",
                "pending_recipient",
                "declined",
                "revoked"
              ]
            },
            "expires_at": {
              "type": "string"
            },
            "revoked_at": {
              "type": "string",
              "nullable": true
            },
            "revision": {
              "type": "number"
            },
            "created_at": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "game_system_id",
            "chat_id",
            "inviter_user_id",
            "invitee_user_id",
            "invitee_name",
            "status",
            "expires_at",
            "revoked_at",
            "revision",
            "created_at"
          ],
          "additionalProperties": false
        }
      },
      "total": {
        "type": "number"
      },
      "page": {
        "type": "number"
      },
      "page_size": {
        "type": "number"
      }
    },
    "required": [
      "invitations",
      "total",
      "page",
      "page_size"
    ],
    "additionalProperties": false
  },
  "SystemInvitationsQuery": {
    "type": "object",
    "properties": {
      "page": {},
      "page_size": {},
      "status": {
        "type": "string",
        "enum": [
          "accepted",
          "cancelled",
          "expired",
          "pending_owner_approval",
          "pending_recipient",
          "declined",
          "revoked"
        ]
      },
      "user_id": {
        "type": "string"
      },
      "search": {
        "type": "string"
      }
    },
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
      "access_mode": {
        "type": "string",
        "enum": [
          "approval",
          "public",
          "password",
          "invite_only"
        ]
      },
      "access_revision": {
        "type": "number"
      },
      "modules": {
        "type": "object",
        "properties": {
          "inventory": {
            "type": "boolean"
          },
          "economy": {
            "type": "boolean"
          },
          "store": {
            "type": "boolean"
          },
          "trading": {
            "type": "boolean"
          },
          "experience": {
            "type": "boolean"
          },
          "daily_rewards": {
            "type": "boolean"
          },
          "events": {
            "type": "boolean"
          },
          "community": {
            "type": "boolean"
          }
        },
        "required": [
          "inventory",
          "economy",
          "store",
          "trading",
          "experience",
          "daily_rewards",
          "events",
          "community"
        ],
        "additionalProperties": false
      },
      "modules_revision": {
        "type": "number"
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
                          },
                          "type": {
                            "type": "string",
                            "enum": [
                              "number"
                            ]
                          },
                          "formula": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "number"
                                    ]
                                  },
                                  "value": {
                                    "type": "number"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "value"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "field"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "selection"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "option": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "option"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "condition"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "resource"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "resource_current",
                                      "resource_max"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "progression"
                                    ]
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "progression_level",
                                      "progression_xp"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "modifier"
                                    ]
                                  },
                                  "key": {
                                    "type": "string"
                                  },
                                  "reference": {
                                    "type": "string",
                                    "enum": [
                                      "modifier",
                                      "effective"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "key",
                                  "reference"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "binary"
                                    ]
                                  },
                                  "operator": {
                                    "type": "string",
                                    "enum": [
                                      "+",
                                      "-",
                                      "*",
                                      "/",
                                      "<",
                                      "<=",
                                      ">",
                                      ">=",
                                      "==",
                                      "!=",
                                      "&&",
                                      "||"
                                    ]
                                  },
                                  "left": {
                                    "$ref": "SheetExpression#"
                                  },
                                  "right": {
                                    "$ref": "SheetExpression#"
                                  }
                                },
                                "required": [
                                  "kind",
                                  "operator",
                                  "left",
                                  "right"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "call"
                                    ]
                                  },
                                  "name": {
                                    "type": "string",
                                    "enum": [
                                      "min",
                                      "max",
                                      "floor",
                                      "ceil",
                                      "not",
                                      "if"
                                    ]
                                  },
                                  "args": {
                                    "type": "array",
                                    "items": {
                                      "$ref": "SheetExpression#"
                                    }
                                  }
                                },
                                "required": [
                                  "kind",
                                  "name",
                                  "args"
                                ],
                                "additionalProperties": false
                              }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
                          "default_value": {
                            "anyOf": [
                              {
                                "type": "string"
                              },
                              {
                                "type": "number"
                              },
                              {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            ]
                          },
                          "access": {
                            "type": "object",
                            "properties": {
                              "read": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master"
                                ]
                              },
                              "write": {
                                "type": "string",
                                "enum": [
                                  "player",
                                  "master",
                                  "creation",
                                  "evolution",
                                  "read_only",
                                  "action"
                                ]
                              }
                            },
                            "required": [
                              "read",
                              "write"
                            ],
                            "additionalProperties": false
                          },
                          "control": {
                            "anyOf": [
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "checkbox"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "repeater"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind"
                                ],
                                "additionalProperties": false
                              },
                              {
                                "type": "object",
                                "properties": {
                                  "kind": {
                                    "type": "string",
                                    "enum": [
                                      "reference",
                                      "collection"
                                    ]
                                  },
                                  "source": {
                                    "type": "string",
                                    "enum": [
                                      "actions",
                                      "effects",
                                      "resources"
                                    ]
                                  }
                                },
                                "required": [
                                  "kind",
                                  "source"
                                ],
                                "additionalProperties": false
                              }
                            ]
                          },
                          "views": {
                            "type": "array",
                            "items": {
                              "type": "string",
                              "enum": [
                                "master",
                                "creation",
                                "evolution",
                                "overview",
                                "session"
                              ]
                            }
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
          },
          "resources": {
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
                "minimum": {
                  "type": "number"
                },
                "initial": {
                  "type": "number"
                },
                "maximum": {
                  "type": "number"
                },
                "maximum_formula": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "number"
                          ]
                        },
                        "value": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "kind",
                        "value"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "field"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "selection"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "option": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "option"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "condition"
                          ]
                        },
                        "key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "kind",
                        "key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "resource"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "resource_current",
                            "resource_max"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "progression"
                          ]
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "progression_level",
                            "progression_xp"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "modifier"
                          ]
                        },
                        "key": {
                          "type": "string"
                        },
                        "reference": {
                          "type": "string",
                          "enum": [
                            "modifier",
                            "effective"
                          ]
                        }
                      },
                      "required": [
                        "kind",
                        "key",
                        "reference"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "binary"
                          ]
                        },
                        "operator": {
                          "type": "string",
                          "enum": [
                            "+",
                            "-",
                            "*",
                            "/",
                            "<",
                            "<=",
                            ">",
                            ">=",
                            "==",
                            "!=",
                            "&&",
                            "||"
                          ]
                        },
                        "left": {
                          "$ref": "SheetExpression#"
                        },
                        "right": {
                          "$ref": "SheetExpression#"
                        }
                      },
                      "required": [
                        "kind",
                        "operator",
                        "left",
                        "right"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "kind": {
                          "type": "string",
                          "enum": [
                            "call"
                          ]
                        },
                        "name": {
                          "type": "string",
                          "enum": [
                            "min",
                            "max",
                            "floor",
                            "ceil",
                            "not",
                            "if"
                          ]
                        },
                        "args": {
                          "type": "array",
                          "items": {
                            "$ref": "SheetExpression#"
                          }
                        }
                      },
                      "required": [
                        "kind",
                        "name",
                        "args"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "edit_mode": {
                  "type": "string",
                  "enum": [
                    "player",
                    "system_owner"
                  ]
                },
                "spend_amount": {
                  "type": "number"
                },
                "recovery": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "fixed"
                          ]
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "full"
                          ]
                        }
                      },
                      "required": [
                        "mode"
                      ],
                      "additionalProperties": false
                    }
                  ]
                },
                "rest_recovery": {
                  "anyOf": [
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "fixed"
                          ]
                        },
                        "amount": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "amount"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "full"
                          ]
                        }
                      },
                      "required": [
                        "mode"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "required": [
                "key",
                "label",
                "minimum",
                "initial",
                "maximum",
                "edit_mode"
              ],
              "additionalProperties": false
            }
          },
          "modifiers": {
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
                "target_key": {
                  "type": "string"
                },
                "amount": {
                  "type": "number"
                }
              },
              "required": [
                "key",
                "label",
                "target_key",
                "amount"
              ],
              "additionalProperties": false
            }
          },
          "effects": {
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
                "description": {
                  "type": "string"
                },
                "modifier": {
                  "type": "object",
                  "properties": {
                    "target_key": {
                      "type": "string"
                    },
                    "amount": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "target_key",
                    "amount"
                  ],
                  "additionalProperties": false
                },
                "duration_minutes": {
                  "type": "number"
                },
                "expires_on_event": {
                  "type": "string"
                },
                "combat_duration": {
                  "type": "object",
                  "properties": {
                    "unit": {
                      "type": "string",
                      "enum": [
                        "turn",
                        "round"
                      ]
                    },
                    "count": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "unit",
                    "count"
                  ],
                  "additionalProperties": false
                },
                "activate_on": {
                  "anyOf": [
                    {
                      "type": "string",
                      "enum": [
                        "level_up"
                      ]
                    },
                    {
                      "type": "string",
                      "enum": [
                        "rest"
                      ]
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "resource_threshold"
                          ]
                        },
                        "resource_key": {
                          "type": "string"
                        },
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "event",
                        "resource_key",
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "attribute_threshold"
                          ]
                        },
                        "attribute_key": {
                          "type": "string"
                        },
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "event",
                        "attribute_key",
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "action_used"
                          ]
                        },
                        "action_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "action_key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "custom_event"
                          ]
                        },
                        "event_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "event_key"
                      ],
                      "additionalProperties": false
                    },
                    {
                      "type": "object",
                      "properties": {
                        "event": {
                          "type": "string",
                          "enum": [
                            "equipment_changed"
                          ]
                        },
                        "operation": {
                          "type": "string",
                          "enum": [
                            "equip",
                            "unequip"
                          ]
                        },
                        "slot_key": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "event",
                        "operation"
                      ],
                      "additionalProperties": false
                    }
                  ]
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "actions": {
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
                "description": {
                  "type": "string"
                },
                "resource_key": {
                  "type": "string"
                },
                "uses_per_rest": {
                  "type": "number"
                },
                "recharge_minutes": {
                  "type": "number"
                },
                "requires_target": {
                  "type": "boolean"
                },
                "roll": {
                  "type": "object",
                  "properties": {
                    "faces": {
                      "type": "number"
                    },
                    "quantity": {
                      "type": "number"
                    },
                    "modifier": {
                      "type": "number"
                    },
                    "attribute_key": {
                      "type": "string"
                    },
                    "keep": {
                      "type": "object",
                      "properties": {
                        "mode": {
                          "type": "string",
                          "enum": [
                            "highest",
                            "lowest"
                          ]
                        },
                        "count": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "mode",
                        "count"
                      ],
                      "additionalProperties": false
                    },
                    "reroll": {
                      "type": "object",
                      "properties": {
                        "direction": {
                          "type": "string",
                          "enum": [
                            "at_or_below",
                            "at_or_above"
                          ]
                        },
                        "threshold": {
                          "type": "number"
                        }
                      },
                      "required": [
                        "direction",
                        "threshold"
                      ],
                      "additionalProperties": false
                    },
                    "critical": {
                      "type": "object",
                      "properties": {
                        "success_at_or_above": {
                          "type": "number"
                        },
                        "failure_at_or_below": {
                          "type": "number"
                        }
                      },
                      "additionalProperties": false
                    },
                    "difficulty": {
                      "type": "number"
                    },
                    "outcome_effects": {
                      "type": "object",
                      "properties": {
                        "success": {
                          "type": "string"
                        },
                        "failure": {
                          "type": "string"
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "faces",
                    "quantity",
                    "modifier"
                  ],
                  "additionalProperties": false
                },
                "field_change": {
                  "type": "object",
                  "properties": {
                    "key": {
                      "type": "string"
                    },
                    "delta": {
                      "type": "number"
                    }
                  },
                  "required": [
                    "key",
                    "delta"
                  ],
                  "additionalProperties": false
                },
                "prerequisites": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "level"
                            ]
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "attribute"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "choice"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "value"
                        ],
                        "additionalProperties": false
                      }
                    ]
                  }
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "abilities": {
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
                "description": {
                  "type": "string"
                },
                "action_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "grant_on_creation": {
                  "type": "boolean"
                },
                "prerequisites": {
                  "type": "array",
                  "items": {
                    "anyOf": [
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "level"
                            ]
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "attribute"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "minimum"
                        ],
                        "additionalProperties": false
                      },
                      {
                        "type": "object",
                        "properties": {
                          "kind": {
                            "type": "string",
                            "enum": [
                              "choice"
                            ]
                          },
                          "field_key": {
                            "type": "string"
                          },
                          "value": {
                            "type": "string"
                          }
                        },
                        "required": [
                          "kind",
                          "field_key",
                          "value"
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
                "action_keys"
              ],
              "additionalProperties": false
            }
          },
          "equipment_slots": {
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
                "category_ids": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "equipment_sets": {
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
                "pieces": {
                  "type": "number"
                },
                "modifiers": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "target_key": {
                        "type": "string"
                      },
                      "amount": {
                        "type": "number"
                      }
                    },
                    "required": [
                      "target_key",
                      "amount"
                    ],
                    "additionalProperties": false
                  }
                },
                "ability_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                },
                "effect_keys": {
                  "type": "array",
                  "items": {
                    "type": "string"
                  }
                }
              },
              "required": [
                "key",
                "label",
                "pieces"
              ],
              "additionalProperties": false
            }
          },
          "rule_events": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string"
                },
                "label": {
                  "type": "string"
                }
              },
              "required": [
                "key",
                "label"
              ],
              "additionalProperties": false
            }
          },
          "creation": {
            "type": "object",
            "properties": {
              "budgets": {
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
                    "points": {
                      "type": "number"
                    },
                    "fields": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "field_key": {
                            "type": "string"
                          },
                          "minimum": {
                            "type": "number"
                          },
                          "maximum": {
                            "type": "number"
                          },
                          "costs": {
                            "type": "array",
                            "items": {
                              "type": "number"
                            }
                          }
                        },
                        "required": [
                          "field_key",
                          "minimum",
                          "maximum"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "key",
                    "label",
                    "points",
                    "fields"
                  ],
                  "additionalProperties": false
                }
              },
              "groups": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "field_key": {
                      "type": "string"
                    },
                    "minimum": {
                      "type": "number"
                    },
                    "maximum": {
                      "type": "number"
                    },
                    "options": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "value": {
                            "type": "string"
                          },
                          "prerequisites": {
                            "type": "array",
                            "items": {
                              "anyOf": [
                                {
                                  "type": "object",
                                  "properties": {
                                    "kind": {
                                      "type": "string",
                                      "enum": [
                                        "attribute"
                                      ]
                                    },
                                    "field_key": {
                                      "type": "string"
                                    },
                                    "minimum": {
                                      "type": "number"
                                    }
                                  },
                                  "required": [
                                    "kind",
                                    "field_key",
                                    "minimum"
                                  ],
                                  "additionalProperties": false
                                },
                                {
                                  "type": "object",
                                  "properties": {
                                    "kind": {
                                      "type": "string",
                                      "enum": [
                                        "choice"
                                      ]
                                    },
                                    "field_key": {
                                      "type": "string"
                                    },
                                    "value": {
                                      "type": "string"
                                    }
                                  },
                                  "required": [
                                    "kind",
                                    "field_key",
                                    "value"
                                  ],
                                  "additionalProperties": false
                                }
                              ]
                            }
                          },
                          "grants": {
                            "type": "object",
                            "properties": {
                              "items": {
                                "type": "array",
                                "items": {
                                  "type": "object",
                                  "properties": {
                                    "item_id": {
                                      "type": "string"
                                    },
                                    "quantity": {
                                      "type": "number"
                                    }
                                  },
                                  "required": [
                                    "item_id",
                                    "quantity"
                                  ],
                                  "additionalProperties": false
                                }
                              },
                              "ability_keys": {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              },
                              "effect_keys": {
                                "type": "array",
                                "items": {
                                  "type": "string"
                                }
                              }
                            },
                            "additionalProperties": false
                          }
                        },
                        "required": [
                          "value"
                        ],
                        "additionalProperties": false
                      }
                    }
                  },
                  "required": [
                    "field_key",
                    "minimum",
                    "maximum"
                  ],
                  "additionalProperties": false
                }
              },
              "templates": {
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
                    "values": {
                      "type": "object",
                      "properties": {},
                      "additionalProperties": {
                        "anyOf": [
                          {
                            "type": "string"
                          },
                          {
                            "type": "number"
                          },
                          {
                            "type": "array",
                            "items": {
                              "type": "string"
                            }
                          }
                        ]
                      }
                    },
                    "grants": {
                      "type": "object",
                      "properties": {
                        "items": {
                          "type": "array",
                          "items": {
                            "type": "object",
                            "properties": {
                              "item_id": {
                                "type": "string"
                              },
                              "quantity": {
                                "type": "number"
                              }
                            },
                            "required": [
                              "item_id",
                              "quantity"
                            ],
                            "additionalProperties": false
                          }
                        },
                        "ability_keys": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        },
                        "effect_keys": {
                          "type": "array",
                          "items": {
                            "type": "string"
                          }
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "key",
                    "label",
                    "values"
                  ],
                  "additionalProperties": false
                }
              },
              "requires_approval": {
                "type": "boolean"
              }
            },
            "additionalProperties": false
          },
          "milestones": {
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
                "level": {
                  "type": "number"
                },
                "requires_approval": {
                  "type": "boolean"
                },
                "after": {
                  "type": "object",
                  "properties": {
                    "milestone_key": {
                      "type": "string"
                    },
                    "choice_key": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "milestone_key",
                    "choice_key"
                  ],
                  "additionalProperties": false
                },
                "choices": {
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
                      "attributes": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": {
                          "type": "number"
                        }
                      },
                      "resources": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": {
                          "type": "number"
                        }
                      },
                      "ability_keys": {
                        "type": "array",
                        "items": {
                          "type": "string"
                        }
                      }
                    },
                    "required": [
                      "key",
                      "label"
                    ],
                    "additionalProperties": false
                  }
                }
              },
              "required": [
                "key",
                "label",
                "choices"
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
  "SystemManagementContext": {
    "type": "object",
    "properties": {
      "system": {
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
          "access_mode": {
            "type": "string",
            "enum": [
              "approval",
              "public",
              "password",
              "invite_only"
            ]
          },
          "access_revision": {
            "type": "number"
          },
          "modules": {
            "type": "object",
            "properties": {
              "inventory": {
                "type": "boolean"
              },
              "economy": {
                "type": "boolean"
              },
              "store": {
                "type": "boolean"
              },
              "trading": {
                "type": "boolean"
              },
              "experience": {
                "type": "boolean"
              },
              "daily_rewards": {
                "type": "boolean"
              },
              "events": {
                "type": "boolean"
              },
              "community": {
                "type": "boolean"
              }
            },
            "required": [
              "inventory",
              "economy",
              "store",
              "trading",
              "experience",
              "daily_rewards",
              "events",
              "community"
            ],
            "additionalProperties": false
          },
          "modules_revision": {
            "type": "number"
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
      "access": {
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
      "capabilities": {
        "type": "object",
        "properties": {
          "enter": {
            "type": "boolean"
          },
          "manageSettings": {
            "type": "boolean"
          },
          "configureRooms": {
            "type": "boolean"
          },
          "createRooms": {
            "type": "boolean"
          },
          "organizeLocalities": {
            "type": "boolean"
          }
        },
        "required": [
          "enter",
          "manageSettings",
          "configureRooms",
          "createRooms",
          "organizeLocalities"
        ],
        "additionalProperties": false
      }
    },
    "required": [
      "system",
      "access",
      "capabilities"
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
      "cancelled",
      "expired",
      "declined",
      "countered",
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
          "cancelled",
          "expired",
          "declined",
          "countered",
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
                "cancelled",
                "expired",
                "declined",
                "countered",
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
          "cancelled",
          "declined",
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
  "TradeSystemsResponse": {
    "type": "array",
    "items": {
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
            "is_active": {
              "type": "boolean"
            },
            "daily_login_timezone": {
              "type": "string"
            },
            "daily_login_rewards_enabled": {
              "type": "boolean"
            },
            "description": {
              "type": "string",
              "nullable": true
            },
            "currency_name": {
              "type": "string"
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
          "type": "null"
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
    }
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
          "closed",
          "waiting",
          "playing"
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
                "closed",
                "waiting",
                "playing"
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
          "closed",
          "waiting",
          "playing"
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
  },
  "SharedActionRoll": {
    "type": "object",
    "properties": {
      "message_id": {
        "type": "string"
      }
    },
    "required": [
      "message_id"
    ],
    "additionalProperties": false
  }
} as const;
