/* eslint-disable */
/** 弱电安防CAD本地图例库。图例为参照 GB/T 4728 / IEC 60617 风格重绘的演示图例，非官方原版标准图集。 */
export type CableType = 'network' | 'power' | 'control' | 'alarm' | 'rs485' | 'signal' | 'video';
export interface CadPort { id:string; name:string; type:string; x:number; y:number; allowedCableTypes:CableType[] }
export interface DeviceLibraryItem { id:string; name:string; category:string; image:string; symbolType:string; description?:string }
export interface CadSymbolDefinition { symbolType:string; name:string; label:string; category:string; type:'svg-vector'; svgPath:string; defaultWidth:number; defaultHeight:number; ports:CadPort[]; style:any; standardNote:string }
export interface ConnectionRule { id:string; name:string; fromSymbolTypes:string[]; fromPortTypes:string[]; toSymbolTypes:string[]; toPortTypes:string[]; allowedCableTypes:CableType[]; message:string }
export const cadSymbolLibraryData = {
  "name": "security-cad-local-symbol-library",
  "version": "1.0.0",
  "description": "弱电安防CAD本地图例库：设备实物库到CAD工程图例的映射、端口与连线规则。",
  "importantNote": "本图例库为参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重新绘制的工程演示图例，不是官方标准原版图集。正式交付可替换为授权CAD图例资源。",
  "cadSymbols": [
    {
      "symbolType": "CCTV_CAMERA",
      "name": "摄像机工程图例",
      "label": "CAM",
      "category": "视频监控类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/cctv-camera.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 12,
          "y": 32,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "dc12v",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 12,
          "y": 42,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "DOME_CAMERA",
      "name": "半球摄像机工程图例",
      "label": "DOME",
      "category": "视频监控类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/dome-camera.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 20,
          "y": 36,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "dc12v",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 76,
          "y": 36,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "NVR",
      "name": "网络录像机工程图例",
      "label": "NVR",
      "category": "视频监控类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/nvr.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 14,
          "y": 34,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "hdmi",
          "name": "HDMI输出",
          "type": "HDMI",
          "x": 82,
          "y": 34,
          "allowedCableTypes": [
            "video"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "ACCESS_CONTROLLER",
      "name": "门禁控制器工程图例",
      "label": "ACU",
      "category": "门禁类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/access-controller.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 16,
          "y": 24,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "relay",
          "name": "继电器输出",
          "type": "RELAY_OUT",
          "x": 80,
          "y": 24,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "rs485",
          "name": "RS485总线",
          "type": "RS485",
          "x": 16,
          "y": 44,
          "allowedCableTypes": [
            "rs485"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 80,
          "y": 44,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "CARD_READER",
      "name": "读卡器工程图例",
      "label": "CR",
      "category": "门禁类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/card-reader.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rs485",
          "name": "RS485接口",
          "type": "RS485",
          "x": 18,
          "y": 34,
          "allowedCableTypes": [
            "rs485"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 78,
          "y": 34,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "ELECTRIC_LOCK",
      "name": "电锁工程图例",
      "label": "EL",
      "category": "门禁类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/electric-lock.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "control",
          "name": "控制端",
          "type": "LOCK_CONTROL",
          "x": 20,
          "y": 36,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "power",
          "name": "电源端",
          "type": "POWER_IN_12V",
          "x": 76,
          "y": 36,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "EXIT_BUTTON",
      "name": "出门按钮工程图例",
      "label": "EXIT",
      "category": "门禁类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/exit-button.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "di",
          "name": "DI输入",
          "type": "DRY_CONTACT",
          "x": 18,
          "y": 34,
          "allowedCableTypes": [
            "signal",
            "control"
          ]
        },
        {
          "id": "com",
          "name": "公共端",
          "type": "COM",
          "x": 78,
          "y": 34,
          "allowedCableTypes": [
            "signal",
            "control"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "INTERCOM_DOOR",
      "name": "访客对讲门口机工程图例",
      "label": "IC-D",
      "category": "访客对讲类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/intercom-door.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 18,
          "y": 32,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "lock",
          "name": "开锁输出",
          "type": "RELAY_OUT",
          "x": 78,
          "y": 32,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 48,
          "y": 50,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "INTERCOM_INDOOR",
      "name": "访客对讲室内机工程图例",
      "label": "IC-I",
      "category": "访客对讲类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/intercom-indoor.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 18,
          "y": 34,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 78,
          "y": 34,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "PIR_DETECTOR",
      "name": "红外探测器工程图例",
      "label": "PIR",
      "category": "入侵报警类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/pir-detector.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "alarm",
          "name": "报警输出",
          "type": "ALARM_OUT",
          "x": 18,
          "y": 36,
          "allowedCableTypes": [
            "alarm"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 78,
          "y": 36,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "ALARM_SIREN",
      "name": "声光报警器工程图例",
      "label": "AL",
      "category": "入侵报警类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/alarm-siren.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "alarm",
          "name": "报警输入",
          "type": "ALARM_IN",
          "x": 18,
          "y": 36,
          "allowedCableTypes": [
            "alarm"
          ]
        },
        {
          "id": "power",
          "name": "DC12V电源输入",
          "type": "POWER_IN_12V",
          "x": 78,
          "y": 36,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "ALARM_PANEL",
      "name": "报警主机工程图例",
      "label": "ACP",
      "category": "入侵报警类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/alarm-panel.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "zone1",
          "name": "防区输入",
          "type": "ZONE_IN",
          "x": 16,
          "y": 24,
          "allowedCableTypes": [
            "alarm"
          ]
        },
        {
          "id": "zone2",
          "name": "防区输入",
          "type": "ZONE_IN",
          "x": 16,
          "y": 44,
          "allowedCableTypes": [
            "alarm"
          ]
        },
        {
          "id": "siren",
          "name": "警号输出",
          "type": "ALARM_OUT",
          "x": 80,
          "y": 24,
          "allowedCableTypes": [
            "alarm"
          ]
        },
        {
          "id": "power",
          "name": "电源输入",
          "type": "POWER_IN_12V",
          "x": 80,
          "y": 44,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "BARRIER_GATE",
      "name": "停车场道闸工程图例",
      "label": "BG",
      "category": "停车场类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/barrier-gate.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "relay",
          "name": "开闸控制",
          "type": "RELAY_IN",
          "x": 20,
          "y": 42,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "power",
          "name": "电源输入",
          "type": "POWER_IN_220V",
          "x": 76,
          "y": 42,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "LPR_CAMERA",
      "name": "车牌识别相机工程图例",
      "label": "LPR",
      "category": "停车场类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/lpr-camera.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45",
          "name": "RJ45网络口",
          "type": "RJ45",
          "x": 18,
          "y": 32,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "relay",
          "name": "道闸联动输出",
          "type": "RELAY_OUT",
          "x": 78,
          "y": 32,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "power",
          "name": "电源输入",
          "type": "POWER_IN_12V",
          "x": 48,
          "y": 50,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "NETWORK_SWITCH",
      "name": "交换机工程图例",
      "label": "SW",
      "category": "网络辅助类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/network-switch.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "rj45_1",
          "name": "RJ45端口1",
          "type": "RJ45",
          "x": 28,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "rj45_2",
          "name": "RJ45端口2",
          "type": "RJ45",
          "x": 38,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "rj45_3",
          "name": "RJ45端口3",
          "type": "RJ45",
          "x": 48,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "rj45_4",
          "name": "RJ45端口4",
          "type": "RJ45",
          "x": 58,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "rj45_5",
          "name": "RJ45端口5",
          "type": "RJ45",
          "x": 68,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        },
        {
          "id": "rj45_6",
          "name": "RJ45端口6",
          "type": "RJ45",
          "x": 78,
          "y": 44,
          "allowedCableTypes": [
            "network"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "POWER_SUPPLY",
      "name": "电源模块工程图例",
      "label": "PSU",
      "category": "网络辅助类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/power-supply.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "ac_in",
          "name": "AC220V输入",
          "type": "POWER_IN_220V",
          "x": 16,
          "y": 34,
          "allowedCableTypes": [
            "power"
          ]
        },
        {
          "id": "dc_out",
          "name": "DC12V输出",
          "type": "POWER_OUT_12V",
          "x": 80,
          "y": 34,
          "allowedCableTypes": [
            "power"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    },
    {
      "symbolType": "IO_MODULE",
      "name": "I/O模块工程图例",
      "label": "I/O",
      "category": "网络辅助类",
      "type": "svg-vector",
      "svgPath": "symbols/svg/io-module.svg",
      "defaultWidth": 96,
      "defaultHeight": 64,
      "ports": [
        {
          "id": "di1",
          "name": "DI输入",
          "type": "DI",
          "x": 16,
          "y": 24,
          "allowedCableTypes": [
            "signal"
          ]
        },
        {
          "id": "di2",
          "name": "DI输入",
          "type": "DI",
          "x": 16,
          "y": 44,
          "allowedCableTypes": [
            "signal"
          ]
        },
        {
          "id": "do1",
          "name": "DO输出",
          "type": "DO",
          "x": 80,
          "y": 24,
          "allowedCableTypes": [
            "control"
          ]
        },
        {
          "id": "do2",
          "name": "DO输出",
          "type": "DO",
          "x": 80,
          "y": 44,
          "allowedCableTypes": [
            "control"
          ]
        }
      ],
      "style": {
        "stroke": "#111111",
        "fill": "none",
        "strokeWidth": 2,
        "textColor": "#111111"
      },
      "standardNote": "参照 GB/T 4728 / IEC 60617 电气简图符号表达风格重绘，非官方原版标准图形。"
    }
  ],
  "deviceLibrary": [
    {
      "id": "cam-bullet-01",
      "name": "枪机摄像机",
      "category": "视频监控类",
      "image": "assets/devices/cam-bullet.png",
      "symbolType": "CCTV_CAMERA",
      "description": "摄像机"
    },
    {
      "id": "cam-dome-01",
      "name": "半球摄像机",
      "category": "视频监控类",
      "image": "assets/devices/cam-dome.png",
      "symbolType": "DOME_CAMERA",
      "description": "半球摄像机"
    },
    {
      "id": "nvr-01",
      "name": "网络录像机",
      "category": "视频监控类",
      "image": "assets/devices/nvr.png",
      "symbolType": "NVR",
      "description": "网络录像机"
    },
    {
      "id": "access-controller-01",
      "name": "门禁控制器",
      "category": "门禁类",
      "image": "assets/devices/access-controller.png",
      "symbolType": "ACCESS_CONTROLLER",
      "description": "门禁控制器"
    },
    {
      "id": "card-reader-01",
      "name": "读卡器",
      "category": "门禁类",
      "image": "assets/devices/card-reader.png",
      "symbolType": "CARD_READER",
      "description": "读卡器"
    },
    {
      "id": "electric-lock-01",
      "name": "电锁",
      "category": "门禁类",
      "image": "assets/devices/electric-lock.png",
      "symbolType": "ELECTRIC_LOCK",
      "description": "电锁"
    },
    {
      "id": "exit-button-01",
      "name": "出门按钮",
      "category": "门禁类",
      "image": "assets/devices/exit-button.png",
      "symbolType": "EXIT_BUTTON",
      "description": "出门按钮"
    },
    {
      "id": "intercom-door-01",
      "name": "访客对讲门口机",
      "category": "访客对讲类",
      "image": "assets/devices/intercom-door.png",
      "symbolType": "INTERCOM_DOOR",
      "description": "访客对讲门口机"
    },
    {
      "id": "intercom-indoor-01",
      "name": "访客对讲室内机",
      "category": "访客对讲类",
      "image": "assets/devices/intercom-indoor.png",
      "symbolType": "INTERCOM_INDOOR",
      "description": "访客对讲室内机"
    },
    {
      "id": "pir-01",
      "name": "红外探测器",
      "category": "入侵报警类",
      "image": "assets/devices/pir.png",
      "symbolType": "PIR_DETECTOR",
      "description": "红外探测器"
    },
    {
      "id": "alarm-siren-01",
      "name": "声光报警器",
      "category": "入侵报警类",
      "image": "assets/devices/alarm-siren.png",
      "symbolType": "ALARM_SIREN",
      "description": "声光报警器"
    },
    {
      "id": "alarm-panel-01",
      "name": "报警主机",
      "category": "入侵报警类",
      "image": "assets/devices/alarm-panel.png",
      "symbolType": "ALARM_PANEL",
      "description": "报警主机"
    },
    {
      "id": "barrier-gate-01",
      "name": "停车场道闸",
      "category": "停车场类",
      "image": "assets/devices/barrier-gate.png",
      "symbolType": "BARRIER_GATE",
      "description": "停车场道闸"
    },
    {
      "id": "lpr-camera-01",
      "name": "车牌识别相机",
      "category": "停车场类",
      "image": "assets/devices/lpr-camera.png",
      "symbolType": "LPR_CAMERA",
      "description": "车牌识别相机"
    },
    {
      "id": "switch-01",
      "name": "交换机",
      "category": "网络辅助类",
      "image": "assets/devices/switch.png",
      "symbolType": "NETWORK_SWITCH",
      "description": "交换机"
    },
    {
      "id": "power-supply-01",
      "name": "电源模块",
      "category": "网络辅助类",
      "image": "assets/devices/power-supply.png",
      "symbolType": "POWER_SUPPLY",
      "description": "电源模块"
    },
    {
      "id": "io-module-01",
      "name": "I/O模块",
      "category": "网络辅助类",
      "image": "assets/devices/io-module.png",
      "symbolType": "IO_MODULE",
      "description": "I/O模块"
    }
  ],
  "cableTypes": [
    {
      "id": "network",
      "name": "网线",
      "color": "#1d4ed8",
      "lineStyle": "solid",
      "strokeWidth": 2
    },
    {
      "id": "power",
      "name": "电源线",
      "color": "#dc2626",
      "lineStyle": "solid",
      "strokeWidth": 2
    },
    {
      "id": "control",
      "name": "控制线",
      "color": "#7c3aed",
      "lineStyle": "solid",
      "strokeWidth": 2
    },
    {
      "id": "alarm",
      "name": "报警线",
      "color": "#f97316",
      "lineStyle": "dash",
      "strokeWidth": 2
    },
    {
      "id": "rs485",
      "name": "RS485总线",
      "color": "#16a34a",
      "lineStyle": "dash",
      "strokeWidth": 2
    },
    {
      "id": "signal",
      "name": "信号线",
      "color": "#0891b2",
      "lineStyle": "dot",
      "strokeWidth": 2
    },
    {
      "id": "video",
      "name": "视频线",
      "color": "#475569",
      "lineStyle": "solid",
      "strokeWidth": 2
    }
  ],
  "connectionRules": [
    {
      "id": "rule_network_camera_switch",
      "name": "摄像机到交换机网络连接",
      "fromSymbolTypes": [
        "CCTV_CAMERA",
        "DOME_CAMERA",
        "LPR_CAMERA"
      ],
      "fromPortTypes": [
        "RJ45"
      ],
      "toSymbolTypes": [
        "NETWORK_SWITCH"
      ],
      "toPortTypes": [
        "RJ45"
      ],
      "allowedCableTypes": [
        "network"
      ],
      "message": "摄像机/车牌识别相机RJ45端口允许通过网线连接交换机RJ45端口。"
    },
    {
      "id": "rule_intercom_switch",
      "name": "访客对讲到交换机网络连接",
      "fromSymbolTypes": [
        "INTERCOM_DOOR",
        "INTERCOM_INDOOR"
      ],
      "fromPortTypes": [
        "RJ45"
      ],
      "toSymbolTypes": [
        "NETWORK_SWITCH"
      ],
      "toPortTypes": [
        "RJ45"
      ],
      "allowedCableTypes": [
        "network"
      ],
      "message": "访客对讲设备RJ45端口允许通过网线连接交换机RJ45端口。"
    },
    {
      "id": "rule_access_lock",
      "name": "门禁控制器到电锁控制连接",
      "fromSymbolTypes": [
        "ACCESS_CONTROLLER"
      ],
      "fromPortTypes": [
        "RELAY_OUT"
      ],
      "toSymbolTypes": [
        "ELECTRIC_LOCK"
      ],
      "toPortTypes": [
        "LOCK_CONTROL"
      ],
      "allowedCableTypes": [
        "control"
      ],
      "message": "门禁控制器继电器输出允许通过控制线连接电锁控制端。"
    },
    {
      "id": "rule_pir_alarm_panel",
      "name": "红外探测器到报警主机防区连接",
      "fromSymbolTypes": [
        "PIR_DETECTOR"
      ],
      "fromPortTypes": [
        "ALARM_OUT"
      ],
      "toSymbolTypes": [
        "ALARM_PANEL"
      ],
      "toPortTypes": [
        "ZONE_IN"
      ],
      "allowedCableTypes": [
        "alarm"
      ],
      "message": "红外探测器报警输出允许通过报警线连接报警主机防区输入。"
    },
    {
      "id": "rule_siren_alarm_panel",
      "name": "报警主机到声光报警器连接",
      "fromSymbolTypes": [
        "ALARM_PANEL"
      ],
      "fromPortTypes": [
        "ALARM_OUT"
      ],
      "toSymbolTypes": [
        "ALARM_SIREN"
      ],
      "toPortTypes": [
        "ALARM_IN"
      ],
      "allowedCableTypes": [
        "alarm"
      ],
      "message": "报警主机警号输出允许通过报警线连接声光报警器报警输入。"
    },
    {
      "id": "rule_power_12v_devices",
      "name": "12V电源到弱电设备供电",
      "fromSymbolTypes": [
        "POWER_SUPPLY"
      ],
      "fromPortTypes": [
        "POWER_OUT_12V"
      ],
      "toSymbolTypes": [
        "CCTV_CAMERA",
        "DOME_CAMERA",
        "ACCESS_CONTROLLER",
        "CARD_READER",
        "ELECTRIC_LOCK",
        "INTERCOM_DOOR",
        "INTERCOM_INDOOR",
        "PIR_DETECTOR",
        "ALARM_SIREN",
        "ALARM_PANEL",
        "LPR_CAMERA"
      ],
      "toPortTypes": [
        "POWER_IN_12V"
      ],
      "allowedCableTypes": [
        "power"
      ],
      "message": "电源模块DC12V输出允许通过电源线连接弱电设备DC12V电源输入。"
    },
    {
      "id": "rule_reader_access_rs485",
      "name": "读卡器到门禁控制器RS485连接",
      "fromSymbolTypes": [
        "CARD_READER"
      ],
      "fromPortTypes": [
        "RS485"
      ],
      "toSymbolTypes": [
        "ACCESS_CONTROLLER"
      ],
      "toPortTypes": [
        "RS485"
      ],
      "allowedCableTypes": [
        "rs485"
      ],
      "message": "读卡器RS485接口允许通过RS485总线连接门禁控制器RS485接口。"
    },
    {
      "id": "rule_exit_button_access",
      "name": "出门按钮到I/O或门禁控制器连接",
      "fromSymbolTypes": [
        "EXIT_BUTTON"
      ],
      "fromPortTypes": [
        "DRY_CONTACT",
        "COM"
      ],
      "toSymbolTypes": [
        "ACCESS_CONTROLLER",
        "IO_MODULE"
      ],
      "toPortTypes": [
        "DI",
        "DRY_CONTACT"
      ],
      "allowedCableTypes": [
        "signal",
        "control"
      ],
      "message": "出门按钮干接点允许接入门禁控制器或I/O模块输入端。"
    },
    {
      "id": "rule_barrier_lpr",
      "name": "车牌识别相机到道闸联动连接",
      "fromSymbolTypes": [
        "LPR_CAMERA"
      ],
      "fromPortTypes": [
        "RELAY_OUT"
      ],
      "toSymbolTypes": [
        "BARRIER_GATE"
      ],
      "toPortTypes": [
        "RELAY_IN"
      ],
      "allowedCableTypes": [
        "control"
      ],
      "message": "车牌识别相机联动输出允许通过控制线连接道闸开闸控制端。"
    }
  ]
} as const;
export const deviceLibrary = cadSymbolLibraryData.deviceLibrary as unknown as DeviceLibraryItem[];
export const cadSymbolLibrary = cadSymbolLibraryData.cadSymbols as unknown as CadSymbolDefinition[];
export const cableTypes = cadSymbolLibraryData.cableTypes;
export const connectionRules = cadSymbolLibraryData.connectionRules as unknown as ConnectionRule[];
export function getCadSymbolByType(symbolType:string){ return cadSymbolLibrary.find(item => item.symbolType === symbolType); }
export function mapDeviceToCadSymbol(deviceId:string){ const d = deviceLibrary.find(item => item.id === deviceId); return d ? getCadSymbolByType(d.symbolType) : undefined; }
export function validateConnection(input:{fromSymbolType:string;fromPortType:string;toSymbolType:string;toPortType:string;cableType:CableType}){
 const direct = connectionRules.find(rule => rule.fromSymbolTypes.includes(input.fromSymbolType) && rule.fromPortTypes.includes(input.fromPortType) && rule.toSymbolTypes.includes(input.toSymbolType) && rule.toPortTypes.includes(input.toPortType) && rule.allowedCableTypes.includes(input.cableType));
 if(direct) return {valid:true, rule:direct, message:direct.message};
 const reverse = connectionRules.find(rule => rule.fromSymbolTypes.includes(input.toSymbolType) && rule.fromPortTypes.includes(input.toPortType) && rule.toSymbolTypes.includes(input.fromSymbolType) && rule.toPortTypes.includes(input.fromPortType) && rule.allowedCableTypes.includes(input.cableType));
 if(reverse) return {valid:true, rule:reverse, message:reverse.message};
 return {valid:false, message:`违规连线：${input.fromSymbolType}.${input.fromPortType} 不允许通过 ${input.cableType} 连接 ${input.toSymbolType}.${input.toPortType}`};
}
