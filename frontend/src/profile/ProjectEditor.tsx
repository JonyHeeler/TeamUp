import { useState } from "react";
import type { ProfileInput } from "../api/client";
import { copy as t } from "../copy";
import { Button } from "../ui/Button";
import { projectFields } from "./fields";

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
  return (
    <div className="custom-editor">
      {projects.map((project, index) => (
        <fieldset
          className="project-editor"
          key={index}
          data-project-reveal={index === addedIndex || undefined}
        >
          <legend>
            {t.project} {index + 1}
          </legend>
          <div className="project-editor-actions">
            {projects.length > 1 && (
              <label>
                顺序
                <select
                  aria-label={`项目 ${index + 1} 的顺序`}
                  value={index}
                  onChange={(event) => {
                    const reordered = [...projects];
                    const [moved] = reordered.splice(index, 1);
                    reordered.splice(Number(event.target.value), 0, moved);
                    setAddedIndex(undefined);
                    setProjects(reordered);
                  }}
                >
                  {projects.map((_, position) => (
                    <option key={position} value={position}>
                      第 {position + 1} 位
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="project-remove"
              type="button"
              aria-label={t.removeProject + " " + (index + 1)}
              onClick={() => {
                setAddedIndex(undefined);
                setProjects(
                  projects.filter((_, position) => position !== index),
                );
              }}
            >
              删除项目
            </button>
          </div>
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
    </div>
  );
}
