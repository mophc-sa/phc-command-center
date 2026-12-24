import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Card, Table } from "antd";
import { brand } from "@/components/phc/antd/theme";

type Row = { id: string; project: string; account: string; third: string; fourth: string; action?: boolean };

/** A short action list (image 04): verbal awards to close, overdue follow-ups. */
export function CloseList({ title, empty, head, rows }: { title: string; empty: string; head: string[]; rows: Row[] }) {
  const navigate = useNavigate();
  return (
    <Card title={title} styles={{ body: { padding: rows.length === 0 ? 16 : 0 } }}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <Table<Row>
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={rows}
          scroll={{ x: "max-content" }}
          columns={[
            {
              title: head[0], dataIndex: "project",
              render: (_, r) => <Link to="/opportunities/$id" params={{ id: r.id }} className="font-medium text-foreground hover:underline">{r.project}</Link>,
            },
            { title: head[1], dataIndex: "account", render: (v: string) => <span className="text-muted-foreground">{v}</span> },
            { title: head[2], dataIndex: "third", render: (v: string) => <span className="tabular-nums">{v}</span> },
            {
              title: head[3], dataIndex: "fourth",
              render: (_, r) =>
                r.action ? (
                  <Button size="small" onClick={() => void navigate({ to: "/opportunities/$id", params: { id: r.id } })}>{r.fourth}</Button>
                ) : (
                  <span className="text-sm" style={{ color: brand.bronze }}>{r.fourth}</span>
                ),
            },
          ]}
        />
      )}
    </Card>
  );
}
