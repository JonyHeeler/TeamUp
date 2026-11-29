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
      <h1 tabIndex={-1}>AI“智能体 +”校赛</h1>
      <p className="competition-lead">
        比赛正在筹备中，我们会在有消息之后第一时间通知大家。
      </p>
    </>
  );
}
