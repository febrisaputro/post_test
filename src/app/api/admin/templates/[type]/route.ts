import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  buildOperatorsTemplateWorkbook,
  buildQuestionsTemplateWorkbook,
} from "@/lib/excel";

export async function GET(
  _request: Request,
  context: { params: Promise<{ type: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { type } = await context.params;

  if (type === "questions") {
    const buffer = buildQuestionsTemplateWorkbook();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="template-pertanyaan-kuisioner.xlsx"',
      },
    });
  }

  if (type === "operators") {
    const buffer = buildOperatorsTemplateWorkbook();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="template-nik-operator.xlsx"',
      },
    });
  }

  return NextResponse.json(
    { error: "Jenis template tidak dikenali." },
    { status: 404 }
  );
}
