import { Button } from "../ui/Button";
import ModelingIntro from "./ModelingIntro";
import { Back, teamsHref, type Navigate } from "./shared";

/** 按比赛编号显示官方赛题介绍。 */
export default function CompetitionPage({
  id,
  navigate,
}: {
  id: string;
  navigate: Navigate;
}) {
  return (
    <article
      className={
        id === "mcm-icm"
          ? "competition-detail modeling-detail"
          : "competition-detail"
      }
    >
      <Back label="返回首页" onClick={() => navigate("/")} />
      {id === "mcm-icm" && <ModelingIntro />}
      {id === "ai-agent-campus" && <AgentIntro />}
      {id === "projects-other" && (
        <>
          <h1 tabIndex={-1}>项目与其他</h1>
          <p className="competition-lead">
            为课题研究、产品开发、校园活动和其他项目寻找队友。
          </p>
        </>
      )}
      <Button tone="blue" onClick={() => navigate(teamsHref(id))}>
        {id === "projects-other" ? "查看项目队伍" : "查看该赛事的队伍"}
      </Button>
    </article>
  );
}

/** 展示 AI 智能体校赛的简介和参与方式。 */
function AgentIntro() {
  return (
    <>
      <p className="competition-eyebrow">AI AGENT+</p>
      <h1 tabIndex={-1}>AI 智能体+ 大赛校赛</h1>
      <p className="competition-lead">
        围绕智能体创意，寻找一起探索和实践的队友。
      </p>
      <h2>从想法到协作</h2>
      <p>
        无论你擅长场景研究、开发实现，还是设计与展示，都可以在这里介绍自己的想法和希望承担的工作，与感兴趣的同学组队。
      </p>
      <h2>比赛信息</h2>
      <p>报名时间、参赛要求和赛程请以学校发布的正式通知为准。</p>
    </>
  );
}
