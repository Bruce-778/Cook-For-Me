export const DIETARY_OPTIONS = [
  "不吃辣", "不吃香菜", "蛋奶素", "纯素", "不吃猪肉", "不吃牛肉", "不吃羊肉", "不吃鸡肉",
  "海鲜过敏", "蛋过敏", "奶过敏", "花生/坚果过敏", "芝麻过敏", "大豆过敏", "麸质限制",
] as const;
export type DietaryOption = typeof DIETARY_OPTIONS[number];
