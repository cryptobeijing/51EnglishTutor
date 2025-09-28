"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import type { QuizQuestion } from "@/app/agentConfigs/englishTutor/listeningComprehension";

interface ListeningExperienceProps {
  title: string;
  description?: string;
  imageSrc?: string;
  showQuestions: boolean;
  quizQuestions?: QuizQuestion[];
  forceShowQuestions?: boolean;
  onAnswerEvaluated?: (data: {
    questionIndex: number;
    choiceIndex: number;
    isCorrect: boolean;
    correctChoiceIndex: number;
    choices: string[];
  }) => void;
}

function ListeningExperience({
  title,
  description,
  imageSrc,
  showQuestions,
  quizQuestions,
  forceShowQuestions = false,
  onAnswerEvaluated,
}: ListeningExperienceProps) {
  const questions = (quizQuestions ?? []).filter(
    (question) =>
      question &&
      typeof question.prompt === "string" &&
      question.prompt.trim().length > 0 &&
      Array.isArray(question.choices) &&
      question.choices.length > 0,
  );

  const [responses, setResponses] = useState<Record<number, number>>({});

  useEffect(() => {
    setResponses({});
  }, [quizQuestions, showQuestions, forceShowQuestions]);

  const handleSelect = (questionIndex: number, choiceIndex: number) => {
    setResponses((prev) => ({ ...prev, [questionIndex]: choiceIndex }));

    const question = questions[questionIndex];
    const correctChoiceIndex = question?.correctChoiceIndex ?? -1;
    const isCorrect = correctChoiceIndex === choiceIndex;

    onAnswerEvaluated?.({
      questionIndex,
      choiceIndex,
      isCorrect,
      correctChoiceIndex,
      choices: question?.choices ?? [],
    });
  };

  const shouldShowQuestions = forceShowQuestions || showQuestions;

  return (
    <div className="flex flex-col flex-1 w-full max-w-6xl bg-white min-h-[80vh] rounded-xl">
      <div className="px-6 pt-4 pb-2 flex flex-col items-center text-center gap-2 border-b border-gray-100">
        <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
        {description && (
          <p className="text-base text-gray-600 max-w-3xl leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <div className="flex-1 px-6 py-3">
        {!!imageSrc && !shouldShowQuestions && (
          <div className="flex justify-center">
            <div className="relative w-full max-w-4xl aspect-video rounded-lg overflow-hidden bg-gray-200">
              <Image
                src={imageSrc}
                alt={title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 900px"
                priority
              />
            </div>
          </div>
        )}

        {shouldShowQuestions && questions.length > 0 && (
          <div className="mt-0 w-full max-w-5xl mx-auto bg-gray-50 border border-gray-200 rounded-lg p-4 text-left shadow-sm flex flex-col">
            <h3 className="text-lg font-semibold text-gray-900">Comprehension Check</h3>
            <p className="text-sm text-gray-500 mt-1">
              Choose the best answer for each question. Letters are labeled for quick reference.
            </p>
            <div className="mt-3 grid gap-4 md:grid-cols-2 flex-1">
              {questions.map((question, questionIndex) => {
                const selectedChoice = responses[questionIndex];
                const isCorrect =
                  selectedChoice !== undefined &&
                  question.correctChoiceIndex !== undefined &&
                  selectedChoice === question.correctChoiceIndex;
                const correctLetter =
                  question.correctChoiceIndex !== undefined
                    ? String.fromCharCode(65 + question.correctChoiceIndex)
                    : undefined;

                return (
                  <div
                    key={`${question.prompt}-${questionIndex}`}
                    className="rounded-md border border-transparent hover:border-gray-200 transition-colors h-full bg-white/40 p-3"
                  >
                    <p className="font-medium text-gray-900">
                      {questionIndex + 1}. {question.prompt}
                    </p>
                    <div className="mt-3 grid gap-2">
                      {question.choices.map((choice, choiceIndex) => {
                        const letter = String.fromCharCode(65 + choiceIndex);
                        const inputId = `quiz-${questionIndex}-${choiceIndex}`;
                        const isSelected = selectedChoice === choiceIndex;

                        return (
                          <label
                            key={inputId}
                            htmlFor={inputId}
                            className={`flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer transition-colors text-sm md:text-base ${
                              isSelected
                                ? "border-gray-900 bg-gray-100"
                                : "border-gray-200 hover:border-gray-400"
                            }`}
                          >
                            <input
                              id={inputId}
                              type="radio"
                              name={`quiz-${questionIndex}`}
                              value={choiceIndex}
                              checked={isSelected}
                              onChange={() => handleSelect(questionIndex, choiceIndex)}
                              className="sr-only"
                            />
                            <span className="font-semibold text-gray-900">{letter})</span>
                            <span className="text-gray-800">{choice}</span>
                          </label>
                        );
                      })}
                    </div>
                    {selectedChoice !== undefined && correctLetter && (
                      <p
                        className={`mt-3 text-sm ${
                          isCorrect ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {isCorrect
                          ? "Great job—your answer matches the key details!"
                          : `Correct answer: ${correctLetter}) ${
                              question.choices[question.correctChoiceIndex!]
                            }`}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ListeningExperience;
