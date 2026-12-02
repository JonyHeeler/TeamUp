import type { OwnProfile, Recruitment, Skill } from "./types";

const people: [string, string, string, string, Skill[], string, string][] = [
  [
    "马斯克",
    "工程学院",
    "机械工程",
    "大四",
    ["development", "project-management"],
    "工程原型",
    "校园配送车路径规划",
  ],
  [
    "罗永浩",
    "人文学院",
    "传播学",
    "大三",
    ["presentation", "video-editing"],
    "答辩演讲",
    "校园创意短片",
  ],
  [
    "乔布斯",
    "设计学院",
    "工业设计",
    "大四",
    ["ui-ux", "product-management"],
    "交互设计",
    "智能自习室原型",
  ],
  [
    "比尔盖茨",
    "软件学院",
    "软件工程",
    "大三",
    ["backend", "development"],
    "接口开发",
    "校园预约系统",
  ],
  [
    "扎克伯格",
    "计算机学院",
    "网络工程",
    "大二",
    ["frontend", "backend"],
    "全栈开发",
    "社团活动平台",
  ],
  [
    "皮卡丘",
    "物理学院",
    "电子信息工程",
    "大二",
    ["development", "data-collection"],
    "数据采集",
    "教室能耗监测",
  ],
  [
    "海绵宝宝",
    "食品学院",
    "食品科学",
    "大一",
    ["data-collection", "user-research"],
    "问卷访谈",
    "食堂满意度调查",
  ],
  [
    "派大星",
    "艺术学院",
    "视觉传达设计",
    "大二",
    ["graphic-design", "slide-design"],
    "视觉叙事",
    "校园公益宣传",
  ],
  [
    "章鱼哥",
    "艺术学院",
    "数字媒体艺术",
    "大三",
    ["graphic-design", "video-editing"],
    "视频剪辑",
    "校园音乐节宣传",
  ],
  [
    "哆啦A梦",
    "自动化学院",
    "自动化",
    "大三",
    ["development", "project-management"],
    "快速原型",
    "智能收纳装置",
  ],
  [
    "野比大雄",
    "外国语学院",
    "英语",
    "大二",
    ["academic-writing", "presentation"],
    "英文摘要",
    "国际交流项目",
  ],
  [
    "诸葛亮",
    "数学学院",
    "统计学",
    "大四",
    ["statistics", "data-analysis"],
    "实验设计",
    "校园交通调查",
  ],
  [
    "孙悟空",
    "体育学院",
    "运动科学",
    "大三",
    ["data-collection", "presentation"],
    "实地调研",
    "运动健康调查",
  ],
  [
    "柯南",
    "公共管理学院",
    "公共事业管理",
    "大二",
    ["user-research", "data-analysis"],
    "需求洞察",
    "失物招领调研",
  ],
  [
    "伏地魔",
    "数学学院",
    "应用数学",
    "大三",
    ["mathematical-modeling", "statistics"],
    "约束优化",
    "食堂排队建模",
  ],
  [
    "钢铁侠",
    "计算机学院",
    "人工智能",
    "大四",
    ["machine-learning", "agent-development"],
    "模型评测",
    "校园问答助手",
  ],
  [
    "蜘蛛侠",
    "软件学院",
    "软件工程",
    "大二",
    ["frontend", "ui-ux"],
    "网页交互",
    "校园志愿者平台",
  ],
];

export const extraProfiles: Record<string, OwnProfile> = Object.fromEntries(
  people.map(
    ([nickname, college, major, grade, skills, specialty, project], index) => {
      const number = index + 5;
      return [
        `extra-${number}`,
        {
          userId: `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
          nickname,
          college,
          major,
          grade,
          skills,
          qq: `DEMO-QQ-${String(number).padStart(3, "0")}`,
          contribution: `擅长${specialty}，可以负责需求梳理、方案实现和成果展示，并与队友一起复核交付。`,
          customSkills: [specialty],
          experience: `参加过“${project}”模拟项目，习惯记录分工、迭代过程和复盘结果。`,
          competitionIntent:
            "希望参加校内竞赛或跨专业项目，赛前沟通任务分工，按节点交付并互相复核。",
          projects: [
            {
              competition: project,
              role: specialty,
              award: "优秀项目（演示）",
              description: `在“${project}”中负责${specialty}，完成需求梳理、成果展示与团队复盘。`,
            },
          ],
          evidenceIds: [],
          publicFields: {
            college: true,
            major: true,
            grade: true,
            experience: true,
            competitionIntent: true,
            qq: false,
          },
          listed: true,
        },
      ];
    },
  ),
);

const teamIdeas: [string, string, Skill[], string][] = [
  [
    "硅谷算力不够队",
    "AI“智能体 +”校赛",
    ["machine-learning", "backend"],
    "为校园问答助手建立评测集并优化推理速度",
  ],
  [
    "交个朋友队",
    "项目与其他",
    ["presentation", "video-editing"],
    "制作校园公益项目的答辩讲稿和短视频",
  ],
  [
    "改变世界再说队",
    "AI“智能体 +”校赛",
    ["ui-ux", "frontend"],
    "设计学习助手的交互原型并完成前端演示",
  ],
  [
    "Windows 不更新队",
    "AI“智能体 +”校赛",
    ["backend", "development"],
    "实现活动报名助手的接口、数据存储和异常处理",
  ],
  [
    "元宇宙先开会队",
    "项目与其他",
    ["frontend", "user-research"],
    "搭建社团活动平台，验证报名和组队流程",
  ],
  [
    "十万伏特调研队",
    "项目与其他",
    ["data-collection", "data-analysis"],
    "采集教室能耗样本，清洗数据并制作可视化报告",
  ],
  [
    "蟹堡王数据队",
    "“美赛” MCM/ICM",
    ["data-analysis", "statistics"],
    "分析模拟问卷，建立基线模型并检验结果",
  ],
  [
    "艺术就是派大星队",
    "项目与其他",
    ["graphic-design", "slide-design"],
    "制作项目海报、图表和答辩幻灯片",
  ],
];

export const extraTeams: Recruitment[] = teamIdeas.map(
  ([teamName, competition, skills, task], index) => {
    const number = index + 3;
    const owner = Object.values(extraProfiles)[index];
    return {
      id: `10000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
      ownerId: owner.userId,
      ownerNickname: owner.nickname,
      competition,
      teamName,
      isPublished: true,
      teamNumber: `20261124${String(number).padStart(3, "0")}`,
      openings: String(1 + (index % 2)),
      skills,
      background: `我们正在准备${competition}，已有初步选题和任务计划。${task}。希望与跨专业队友一起完成演示和最终汇报。`,
      requirements: [
        { skills, expectation: `${task}，请记录过程并与队友共同复核成果。` },
      ],
      createdAt: `2026-11-${String(20 + number).padStart(2, "0")}T00:00:00Z`,
    };
  },
);
