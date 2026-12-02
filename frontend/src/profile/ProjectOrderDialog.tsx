import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

/** 通过键盘或拖动调整项目经历顺序。 */
export default function ProjectOrderDialog({
  names,
  close,
  apply,
}: {
  names: string[];
  close: () => void;
  apply: (order: number[]) => void;
}) {
  const [order, setOrder] = useState(() => names.map((_, index) => index));
  const [dropAt, setDropAt] = useState<number>();
  const [announcement, setAnnouncement] = useState("");
  const drag = useRef<{ pointer: number; from: number; y: number } | undefined>(
    undefined,
  );
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= order.length) return;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrder(next);
    setAnnouncement(`${name(item)}已移动到第 ${to + 1} 位`);
  }

  function name(index: number) {
    return names[index].trim() || `未命名项目 ${index + 1}`;
  }

  function target(list: HTMLOListElement, y: number) {
    const index = Array.from(list.children).findIndex(
      (row) => y < row.getBoundingClientRect().bottom,
    );
    return index === -1 ? order.length - 1 : index;
  }

  function track(list: HTMLOListElement) {
    const scrolling = list.closest<HTMLElement>(".dialog-content");
    function update() {
      if (!drag.current || !scrolling) return;
      const { y } = drag.current;
      const { top, bottom } = scrolling.getBoundingClientRect();
      if (y < top + 32) scrolling.scrollTop -= 8;
      if (y > bottom - 32) scrolling.scrollTop += 8;
      setDropAt(target(list, y));
      frame.current = requestAnimationFrame(update);
    }
    frame.current = requestAnimationFrame(update);
  }

  function stop() {
    drag.current = undefined;
    cancelAnimationFrame(frame.current);
    setDropAt(undefined);
  }

  return (
    <Dialog
      title="调整项目顺序"
      closeLabel="关闭"
      close={close}
      className="project-order-dialog"
    >
      {(dismiss) => (
        <>
          <p className="consent">
            上下拖动比赛名称排序，也可以聚焦后按 ↑ / ↓ 移动。
          </p>
          <ol
            className="project-order-list"
            onPointerMove={(event) => {
              if (drag.current?.pointer !== event.pointerId) return;
              drag.current.y = event.clientY;
            }}
            onPointerUp={(event) => {
              if (drag.current?.pointer !== event.pointerId) return;
              move(
                drag.current.from,
                target(event.currentTarget, event.clientY),
              );
              stop();
            }}
            onLostPointerCapture={stop}
          >
            {order.map((item, index) => (
              <li
                key={item}
                data-drop={
                  dropAt === index && index !== drag.current?.from
                    ? index < (drag.current?.from ?? index)
                      ? "before"
                      : "after"
                    : undefined
                }
              >
                <button
                  type="button"
                  className="project-order-item"
                  onPointerDown={(event) => {
                    if (event.button !== 0 || drag.current) return;
                    const list = event.currentTarget.closest("ol")!;
                    list.setPointerCapture(event.pointerId);
                    drag.current = {
                      pointer: event.pointerId,
                      from: index,
                      y: event.clientY,
                    };
                    track(list);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                      return;
                    event.preventDefault();
                    move(index, index + (event.key === "ArrowUp" ? -1 : 1));
                  }}
                >
                  {name(item)}
                </button>
              </li>
            ))}
          </ol>
          <span className="project-order-status" role="status">
            {announcement}
          </span>
          <div className="dialog-actions">
            <Button type="button" onClick={dismiss}>
              取消
            </Button>
            <Button
              type="button"
              tone="blue"
              onClick={() => {
                apply(order);
                dismiss();
              }}
            >
              应用顺序
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
