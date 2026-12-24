"use client";
import { Calendar } from "@/components/calendar";
import { Head, useStore } from "@/components/shell";
export default function Page() { return <><Head title="Calendar" sub="Press a day to see what to do." /><Calendar rows={useStore().rows} /></>; }
