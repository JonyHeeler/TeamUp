const officialRules =
  "https://www.contest.comap.com/undergraduate/contests/mcm/instructions.html";
const pastProblems =
  "https://contest.comap.com/undergraduate/contests/matrix/index.html";

const skills = [
  [
    "数学建模",
    "把现实问题转化为数学问题，明确假设，并选择合适的微分方程、回归或规划模型。",
  ],
  ["编程", "用 Python、MATLAB 或 R 处理数据、求解模型、运行仿真并绘制结果。"],
  ["数据分析", "查找并清洗数据，从数据中找规律，再用结果检验模型是否合理。"],
  [
    "英文学术写作",
    "把模型假设、建模过程、计算结果和检验方法写清楚，让读者能顺着论文理解结论。",
  ],
  ["团队协作", "约定分工和交付时间，让建模、编程与写作同步推进。"],
];

const examples = [
  [
    "A 题 · 手机电池耗电建模",
    "如何根据屏幕使用、应用运行和环境温度，预测手机在不同使用条件下的电量消耗？",
    "连续型问题",
  ],
  [
    "B 题 · 利用太空电梯建设月球基地",
    "如何设计运输方案、规划资源分配，并比较不同方案的成本和工期？",
    "离散型问题",
  ],
  [
    "D 题 · 体育管理与成功",
    "如何把球队表现和经营数据纳入同一个模型，帮助球队管理层作出决策？",
    "运筹学与网络科学",
  ],
  [
    "E 题 · 被动式太阳能遮阳",
    "如何通过建筑遮阳设计，在采光、能耗和热舒适度之间取得平衡？",
    "可持续发展",
  ],
];

const roles = [
  [
    "建模手",
    "负责数学模型",
    ["分析题目并提出假设", "选择数学方法", "建立核心模型", "检验模型及其假设"],
  ],
  [
    "程序手",
    "负责数据与计算",
    [
      "用 Python 或 MATLAB 实现模型",
      "收集和清洗数据",
      "求解模型并运行仿真",
      "绘制结果图表",
    ],
  ],
  [
    "论文手",
    "负责写作与整合",
    [
      "搭建论文结构",
      "撰写英文论文",
      "统一图表和格式",
      "整理摘要、结论和参考文献",
    ],
  ],
] as const;

/** 展示指南中的比赛和分工对照表。 */
function GuideTable({
  headings,
  rows,
}: {
  headings: string[];
  rows: string[][];
}) {
  return (
    <table className="modeling-table">
      <thead>
        <tr>
          {headings.map((heading) => (
            <th key={heading} scope="col">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, ...cells]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            {cells.map((cell) => (
              <td key={cell}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 展示美赛规则、组队分工和准备流程。 */
export default function ModelingIntro() {
  return (
    <>
      <h1 tabIndex={-1}>“美赛” MCM/ICM</h1>
      <p className="competition-lead">
        从六道现实问题中选一道，和队友一起建模、验证方案，并在规定时间内提交一篇英文论文。
      </p>

      <section>
        <h2>一、美赛具体比什么？</h2>
        <p>
          美赛由美国数学及其应用联合会（COMAP）举办，包含 MCM 和 ICM
          两项国际竞赛。两项竞赛都要求队伍围绕开放性问题建立模型，并用论文说明解决方案。
        </p>
        <GuideTable
          headings={["类别", "英文全称", "主要方向"]}
          rows={[
            ["MCM", "Mathematical Contest in Modeling", "数学建模"],
            ["ICM", "Interdisciplinary Contest in Modeling", "跨学科建模"],
          ]}
        />
        <h3>1. MCM 数学建模竞赛</h3>
        <ul>
          <li>
            <strong>A 题 · 连续型问题</strong>
            ，常涉及微分方程、连续变化过程和动力学。
          </li>
          <li>
            <strong>B 题 · 离散型问题</strong>，常涉及组合优化、网络和离散决策。
          </li>
          <li>
            <strong>C 题 · 数据分析问题</strong>
            ，常涉及统计分析、数据挖掘、预测和机器学习。
          </li>
        </ul>
        <h3>2. ICM 交叉学科建模竞赛</h3>
        <ul>
          <li>
            <strong>D 题 · 运筹学与网络科学</strong>
            ，常涉及资源分配、网络优化和决策。
          </li>
          <li>
            <strong>E 题 · 可持续发展</strong>，常涉及能源、环境和生态。
          </li>
          <li>
            <strong>F 题 · 政策问题</strong>
            ，常涉及公共政策、社会问题和经济决策。
          </li>
        </ul>
        <p>每支队伍从 A 至 F 六道题里选一道作答。</p>
      </section>

      <section>
        <h2>二、美赛怎么参加？</h2>
        <p>
          可以先在 TeamUP 找同校队友，再由同校指导老师或符合资格的指导人通过
          COMAP 为队伍报名。
        </p>
        <GuideTable
          headings={["项目", "内容"]}
          rows={[
            ["参赛人数", "每队 1 至 3 人，每位同学只能参加一支队伍"],
            ["参赛对象", "同一学校的在读高中生或大学本科生"],
            ["竞赛形式", "在线参赛，队内协作完成选题、分析、建模和写作"],
            ["竞赛时长", "通常约 4 天"],
            [
              "提交成果",
              "在线提交一份英文 PDF 论文，2027 年正文及附录等合计最多 25 页",
            ],
          ]}
        />
        <h3 className="modeling-schedule-title">
          <span className="modeling-tag modeling-tag--blue">
            2027 年美赛赛程
          </span>
        </h3>
        <GuideTable
          headings={["事项", "北京时间", "美国东部标准时间"]}
          rows={[
            ["报名截止", "1 月 29 日 04:00 前", "1 月 28 日 15:00 前"],
            ["比赛开始", "1 月 29 日 06:00", "1 月 28 日 17:00"],
            ["停止答题", "2 月 2 日 09:00", "2 月 1 日 20:00"],
            ["论文提交截止", "2 月 2 日 10:00", "2 月 1 日 21:00"],
          ]}
        />
        <p>
          从开赛到停止答题有 <strong>99 小时</strong>
          。之后的一小时用于提交论文。组队时可以提前约好选题、模型复核和论文定稿的时间。
        </p>
        <p className="modeling-source">
          <a href={officialRules} target="_blank" rel="noreferrer">
            COMAP 官方规则、报名与赛程 ↗
          </a>
        </p>
      </section>

      <section>
        <h2>三、参加美赛需要什么能力？</h2>
        <p>找队友时，可以围绕这五项能力交流各自擅长的工作。</p>
        <ol className="modeling-panel modeling-entries" role="list">
          {skills.map(([name, description], index) => (
            <li key={name}>
              <h3>
                {index + 1}. {name}
              </h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <p>
          <strong>队伍需要把问题完整地解决并讲清楚。</strong>
          组队时，可以请彼此举例说明做过什么、能独立承担哪一部分，以及需要队友怎样配合。
        </p>
      </section>

      <section>
        <h2>四、美赛的奖项有哪些？</h2>
        <p>美赛采用分级评审。下面的字母是在国内常见的结果简称。</p>
        <GuideTable
          headings={["简称", "官方英文名称", "结果说明"]}
          rows={[
            ["O 奖", "Outstanding Winner", "最高等级"],
            ["F 奖", "Finalist", "进入最终评审"],
            ["M 奖", "Meritorious", "优秀成果"],
            ["H 奖", "Honorable Mention", "荣誉提名"],
            ["S", "Successful Participant", "成功参赛"],
          ]}
        />
        <p>
          评审看重队伍怎样分析问题、为什么选用该模型，以及结论能否得到数据与推理的支持。具体结果以当年官方公布为准。
        </p>
      </section>

      <section>
        <h2>五、美赛真题是什么样的？</h2>
        <p>下面四道 2026 年真题，展示了不同方向会遇到的建模任务。</p>
        <ul className="modeling-entries modeling-examples">
          {examples.map(([title, description, category]) => (
            <li key={title}>
              <h3>2026 年 {title}</h3>
              <p>{description}</p>
              <span className="modeling-tag">{category}</span>
            </li>
          ))}
        </ul>
        <p className="modeling-source">
          <a href={pastProblems} target="_blank" rel="noreferrer">
            COMAP 历年官方赛题 ↗
          </a>
        </p>
        <p>
          做真题时，可以先试着回答三个问题：需要解决什么、为什么选这个方法、怎样检验方案有效。
        </p>
      </section>

      <section>
        <h2>六、三人队怎么分工？</h2>
        <p>如果你们组成三人队，可以按建模、编程和论文写作分配主责。</p>
        <ul className="modeling-panel modeling-entries modeling-roles">
          {roles.map(([name, title, tasks]) => (
            <li key={name}>
              <span className="modeling-tag">{name}</span>
              <h3>{title}</h3>
              <ul>
                {tasks.map((task) => (
                  <li key={task}>{task}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p>
          每位队员都应理解核心模型，能说明主要假设、计算结果和结论。发布招募时，可以把「缺一位程序手」写得更具体，例如「负责清洗原始数据、实现求解代码和绘制结果图」。
        </p>
      </section>

      <section>
        <h2>七、应该如何准备美赛？</h2>
        <p>第一次参赛，可以从建模基础开始，再和队友一起做一轮限时练习。</p>
        <GuideTable
          headings={["阶段", "学习内容", "练习目标"]}
          rows={[
            ["第一阶段", "数学建模基础", "把现实问题转化为变量、假设和模型"],
            ["第二阶段", "Python / MATLAB", "完成数据处理、计算和绘图"],
            ["第三阶段", "常见数学模型", "练习回归、预测、优化、评价和仿真"],
            ["第四阶段", "英文论文写作", "用清楚的结构呈现假设、方法和结果"],
            ["第五阶段", "历年真题训练", "从选题到提交，完整模拟一次竞赛"],
          ]}
        />
        <p>
          <strong>2027 年 AI 使用要求。</strong>COMAP 允许负责任地使用 AI
          工具，参赛队仍需独立完成实质性分析并核验相关内容。使用 AI
          时，应说明所用模型和用途，在正文和参考文献中注明，并在论文后附上 AI
          使用报告。该报告单独计算页数。
        </p>
      </section>
    </>
  );
}
