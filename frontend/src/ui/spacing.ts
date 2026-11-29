/** 为展示文字补充中西文间距，不改动原始输入。 */
export function spacing(text: string): string {
  return text
    .replace(/([\u3400-\u9fff\uf900-\ufaff])([A-Za-z0-9])/g, "$1 $2")
    .replace(/([A-Za-z0-9])([\u3400-\u9fff\uf900-\ufaff])/g, "$1 $2");
}
