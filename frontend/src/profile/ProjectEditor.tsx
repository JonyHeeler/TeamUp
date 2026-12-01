import { useState } from "react";
import type { ProfileInput } from "../api/client";
import { copy as t } from "../copy";
import { Button } from "../ui/Button";
import { projectFields } from "./fields";
import ProjectOrderDialog from "./ProjectOrderDialog";

type Project = NonNullable<ProfileInput["projects"]>[number];

/** 编辑名片中的项目经历。 */
export default function ProjectEditor({
  projects,
  setProjects,
}: {
  projects: Project[];
  setProjects: (projects: Project[]) => void;
}) {
  const [addedIndex, setAddedIndex] = useState<number>();
  const [sorting, setSorting] = useState(false);
  return (
    <div className="custom-editor">
      <div className="project-list-actions">
        {projects.length < 20 && (
          <Button
            type="button"
            onClick={() => {
              setAddedIndex(projects.length);
              setProjects([
                ...projects,
                { competition: "", role: "", award: "", description: "" },
              ]);
            }}
          >
            {t.addProject}
          </Button>
        )}
        {projects.length > 1 && (
          <Button type="button" onClick={() => setSorting(true)}>
            调整项目顺序
          </Button>
        )}
      </div>
      {projects.map((project, index) => (
        <fieldset
          className="project-editor"
          key={index}
          data-project-reveal={index === addedIndex || undefined}
        >
          <legend>
            {t.project} {index + 1}
          </legend>
          <button
            className="icon-button project-remove"
            type="button"
            aria-label={t.removeProject + " " + (index + 1)}
            title={t.removeProject}
            onClick={() => {
              setAddedIndex(undefined);
              setProjects(projects.filter((_, position) => position !== index));
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
          {projectFields.map(([field, label]) => {
            const props = {
              value: project[field] ?? "",
              /** 更新当前项目的单个表单字段。 */
              onChange: (
                event: React.ChangeEvent<
                  HTMLInputElement | HTMLTextAreaElement
                >,
              ) =>
                setProjects(
                  projects.map((item, position) =>
                    position === index
                      ? { ...item, [field]: event.target.value }
                      : item,
                  ),
                ),
            };
            return (
              <label key={field} className={`project-field-${field}`}>
                {label}
                {field === "description" ? (
                  <textarea {...props} maxLength={500} />
                ) : (
                  <input
                    {...props}
                    required={field === "competition"}
                    maxLength={80}
                  />
                )}
              </label>
            );
          })}
        </fieldset>
      ))}
      {sorting && (
        <ProjectOrderDialog
          names={projects.map((project) => project.competition)}
          close={() => setSorting(false)}
          apply={(order) => {
            setAddedIndex(undefined);
            setProjects(order.map((index) => projects[index]));
          }}
        />
      )}
    </div>
  );
}
