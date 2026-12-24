"use client";
import { Calendar } from "@/components/calendar";
import { Head, useStore } from "@/components/shell";
export default function Page() { return <><Head title="Calendar" sub="Callbacks and promises, on the day they are due." /><Calendar rows={useStore().rows} /></>; }
